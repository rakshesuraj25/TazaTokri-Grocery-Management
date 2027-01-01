package com.tazatokri;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.lang.reflect.Proxy;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

import org.junit.jupiter.api.Test;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.AbstractPlatformTransactionManager;
import org.springframework.transaction.support.DefaultTransactionStatus;
import org.springframework.transaction.support.TransactionTemplate;

import com.tazatokri.common.BadRequestException;
import com.tazatokri.common.PaymentGatewayException;
import com.tazatokri.payment.Payment;
import com.tazatokri.payment.PaymentKind;
import com.tazatokri.payment.PaymentMethod;
import com.tazatokri.payment.PaymentRepository;
import com.tazatokri.payment.PaymentStatus;
import com.tazatokri.payment.RazorpayGateway;
import com.tazatokri.payment.RefundService;

/** Refund job: no double refund after a lost commit, and a bounded number of retries. */
class RefundRetryTests {

    /** Runs callbacks inline; rollback is simulated by the tests restoring state where needed. */
    private static TransactionTemplate inlineTx() {
        return new TransactionTemplate(new AbstractPlatformTransactionManager() {
            @Override protected Object doGetTransaction() { return new Object(); }
            @Override protected void doBegin(Object transaction, TransactionDefinition definition) { }
            @Override protected void doCommit(DefaultTransactionStatus status) { }
            @Override protected void doRollback(DefaultTransactionStatus status) { }
        });
    }

    private static Payment payment(long id, PaymentKind kind, PaymentStatus status, String providerPaymentId) {
        Payment p = new Payment();
        p.setId(id);
        p.setOrderId(500L);
        p.setKind(kind);
        p.setMethod(PaymentMethod.RAZORPAY);
        p.setStatus(status);
        p.setAmount(new BigDecimal("40.00"));
        p.setProviderPaymentId(providerPaymentId);
        return p;
    }

    private static PaymentRepository repo(Map<Long, Payment> store) {
        return (PaymentRepository) Proxy.newProxyInstance(
                PaymentRepository.class.getClassLoader(),
                new Class<?>[] { PaymentRepository.class },
                (proxy, m, a) -> switch (m.getName()) {
                    case "findByKindAndStatusOrderByIdAsc" -> {
                        List<Payment> out = new ArrayList<>();
                        for (Payment p : store.values()) {
                            if (p.getKind() == a[0] && p.getStatus() == a[1]) out.add(p);
                        }
                        yield out;
                    }
                    case "findByIdForUpdate" -> Optional.ofNullable(store.get((Long) a[0]));
                    case "findFirstByOrderIdAndMethodAndKindAndStatus" -> store.values().stream()
                            .filter(p -> p.getOrderId().equals(a[0]) && p.getMethod() == a[1]
                                    && p.getKind() == a[2] && p.getStatus() == a[3])
                            .findFirst();
                    case "findByOrderIdAndMethodAndKindAndStatusInOrderByIdAsc" -> store.values().stream()
                            .filter(p -> p.getOrderId().equals(a[0]) && p.getMethod() == a[1]
                                    && p.getKind() == a[2] && ((java.util.Collection<?>) a[3]).contains(p.getStatus()))
                            .sorted(java.util.Comparator.comparing(Payment::getId))
                            .toList();
                    case "netPaid" -> store.values().stream()
                            .filter(p -> p.getStatus() == PaymentStatus.SUCCESS
                                    || (p.getKind() == PaymentKind.REFUND && p.getStatus() == PaymentStatus.PENDING))
                            .map(p -> p.getKind() == PaymentKind.REFUND ? p.getAmount().negate() : p.getAmount())
                            .reduce(BigDecimal.ZERO, BigDecimal::add);
                    default -> throw new UnsupportedOperationException("PaymentRepository." + m.getName());
                });
    }

    private static Map<Long, Payment> storeWithPendingRefund() {
        Map<Long, Payment> store = new ConcurrentHashMap<>();
        store.put(1L, payment(1L, PaymentKind.COLLECTION, PaymentStatus.SUCCESS, "pay_123"));
        store.put(2L, payment(2L, PaymentKind.REFUND, PaymentStatus.PENDING, null));
        return store;
    }

    @Test
    void reusesExistingGatewayRefundInsteadOfRefundingTwice() throws Exception {
        Map<Long, Payment> store = storeWithPendingRefund();
        AtomicInteger refundCalls = new AtomicInteger();
        RazorpayGateway gateway = new RazorpayGateway("", "", "") {
            @Override public boolean isConfigured() { return true; }
            @Override public Optional<String> findRefundIdByReceipt(String paymentId, String receipt) {
                // An earlier run reached Razorpay but its DB commit was lost.
                return "refund-2".equals(receipt) ? Optional.of("rfnd_existing") : Optional.empty();
            }
            @Override public String refund(String paymentId, long amountPaise, String receipt) {
                refundCalls.incrementAndGet();
                return "rfnd_new";
            }
        };

        int done = new RefundService(repo(store), gateway, inlineTx()).processPending();

        assertEquals(1, done);
        assertEquals(0, refundCalls.get(), "must not create a second refund for the same receipt");
        assertEquals(PaymentStatus.SUCCESS, store.get(2L).getStatus());
        assertEquals("rfnd_existing", store.get(2L).getReference());
    }

    @Test
    void stopsRetryingAndMarksFailedAfterMaxAttempts() throws Exception {
        Map<Long, Payment> store = storeWithPendingRefund();
        RazorpayGateway gateway = new RazorpayGateway("", "", "") {
            @Override public boolean isConfigured() { return true; }
            @Override public Optional<String> findRefundIdByReceipt(String paymentId, String receipt) {
                return Optional.empty();
            }
            @Override public String refund(String paymentId, long amountPaise, String receipt) {
                throw new PaymentGatewayException("Razorpay refund failed", new RuntimeException("BAD_REQUEST"));
            }
        };
        RefundService service = new RefundService(repo(store), gateway, inlineTx());

        for (int run = 1; run <= 4; run++) {
            assertEquals(0, service.processPending());
            assertEquals(PaymentStatus.PENDING, store.get(2L).getStatus(), "still retrying after run " + run);
            assertEquals(run, store.get(2L).getAttemptCount());
        }
        assertNotNull(store.get(2L).getLastError());

        service.processPending();
        assertEquals(PaymentStatus.FAILED, store.get(2L).getStatus(), "gives up after 5 attempts");
        assertEquals(5, store.get(2L).getAttemptCount());

        // A FAILED refund is no longer picked up by the job.
        service.processPending();
        assertEquals(5, store.get(2L).getAttemptCount());
        assertNull(store.get(1L).getLastError());
    }

    @Test
    void failedRefundCanBeListedAndRetriedButNeverPaidTwice() throws Exception {
        Map<Long, Payment> store = storeWithPendingRefund();
        store.get(2L).setStatus(PaymentStatus.FAILED);
        store.get(2L).setAttemptCount(5);
        RefundService service = new RefundService(repo(store), new RazorpayGateway("", "", ""), inlineTx());

        assertEquals(1, service.listFailed().size());
        service.retry(2L);
        assertEquals(PaymentStatus.PENDING, store.get(2L).getStatus());
        assertEquals(0, store.get(2L).getAttemptCount());
        assertThrows(BadRequestException.class, () -> service.retry(2L), "only failed refunds can be retried");

        // Another refund has since covered the money: retrying the failed one must be refused.
        store.get(2L).setStatus(PaymentStatus.FAILED);
        store.put(3L, payment(3L, PaymentKind.REFUND, PaymentStatus.SUCCESS, null));
        assertThrows(BadRequestException.class, () -> service.retry(2L));
        assertEquals(PaymentStatus.FAILED, store.get(2L).getStatus());
    }

    @Test
    void anOrderPaidTwiceIsRefundedFromThePaymentThatStillHasEnough() throws Exception {
        Map<Long, Payment> store = storeWithPendingRefund();
        store.put(3L, payment(3L, PaymentKind.COLLECTION, PaymentStatus.SUCCESS, "pay_second"));
        List<String> refunded = new ArrayList<>();
        RazorpayGateway gateway = new RazorpayGateway("", "", "") {
            @Override public boolean isConfigured() { return true; }
            @Override public Optional<String> findRefundIdByReceipt(String paymentId, String receipt) {
                return Optional.empty();
            }
            @Override public long refundablePaise(String paymentId) {
                return "pay_123".equals(paymentId) ? 500 : 4000;
            }
            @Override public String refund(String paymentId, long amountPaise, String receipt) {
                refunded.add(paymentId + ":" + amountPaise);
                return "rfnd_new";
            }
        };

        assertEquals(1, new RefundService(repo(store), gateway, inlineTx()).processPending());
        assertEquals(List.of("pay_second:4000"), refunded);
    }
}
