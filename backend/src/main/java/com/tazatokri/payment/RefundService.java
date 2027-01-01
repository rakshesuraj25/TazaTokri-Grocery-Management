package com.tazatokri.payment;

import com.tazatokri.common.ResourceNotFoundException;
import java.time.LocalDateTime;
import java.math.BigDecimal;
import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import com.tazatokri.common.BadRequestException;
import com.tazatokri.order.CustomerOrder;
import com.tazatokri.order.CustomerOrderRepository;
import com.tazatokri.order.OrderLifecycleAuditService;
import com.tazatokri.order.OrderPaymentStatus;
import com.tazatokri.order.OrderStatus;

@Service
public class RefundService {

    private static final Logger log = LoggerFactory.getLogger(RefundService.class);

    private final PaymentRepository payments;
    private final RazorpayGateway gateway;
    private final TransactionTemplate tx;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private CustomerOrderRepository orders;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private OrderLifecycleAuditService auditService;

    public RefundService(PaymentRepository payments, RazorpayGateway gateway, TransactionTemplate tx) {
        this.payments = payments;
        this.gateway = gateway;
        this.tx = tx;
    }

    /** Returns how many refunds were completed. One failure does not stop the others. */
    static final int MAX_ATTEMPTS = 5;

    public record FailedRefund(Long id, Long orderId, BigDecimal amount, int attempts,
                               String lastError, LocalDateTime createdAt) {}

    /** Refunds the job gave up on; the customer is still owed this money. */
    public List<FailedRefund> listFailed() {
        return payments.findByKindAndStatusOrderByIdAsc(PaymentKind.REFUND, PaymentStatus.FAILED).stream()
                .map(r -> new FailedRefund(r.getId(), r.getOrderId(), r.getAmount(), r.getAttemptCount(),
                        r.getLastError(), r.getCreatedAt()))
                .toList();
    }

    /** Puts a failed refund back in the queue with a fresh set of attempts. */
    public void retry(Long id) {
        tx.executeWithoutResult(status -> {
            Payment r = payments.findByIdForUpdate(id)
                    .filter(x -> x.getKind() == PaymentKind.REFUND)
                    .orElseThrow(() -> new ResourceNotFoundException("Refund not found: " + id));
            if (r.getStatus() != PaymentStatus.FAILED) {
                throw new BadRequestException("Only a failed refund can be retried");
            }
            // netPaid excludes FAILED rows: if another refund already covered it, do not pay twice.
            if (payments.netPaid(r.getOrderId()).compareTo(r.getAmount()) < 0) {
                throw new BadRequestException("This order no longer has enough paid money left to refund");
            }
            r.setStatus(PaymentStatus.PENDING);
            r.setAttemptCount(0);
            r.setLastError(null);
        });
    }

    public int processPending() {
        if (!gateway.isConfigured()) {
            throw new BadRequestException("Online payment is not configured");
        }
        List<Long> ids = payments.findByKindAndStatusOrderByIdAsc(PaymentKind.REFUND, PaymentStatus.PENDING)
                .stream().map(Payment::getId).toList();
        int done = 0;
        for (Long id : ids) {
            try {
                tx.executeWithoutResult(status -> refundOne(id));   // one transaction per refund
                done++;
            } catch (Exception e) {
                // The refund transaction rolled back; record the failure in its own transaction.
                try {
                    tx.executeWithoutResult(status -> recordFailure(id, e));
                } catch (Exception inner) {
                    log.error("Could not record failure for refund {}", id, inner);
                }
            }
        }
        return done;
    }

    private void refundOne(Long id) {
        Payment r = payments.findByIdForUpdate(id).orElseThrow();
        if (r.getStatus() != PaymentStatus.PENDING) {
            return;
        }
        List<Payment> paid = payments.findByOrderIdAndMethodAndKindAndStatusInOrderByIdAsc(r.getOrderId(),
                PaymentMethod.RAZORPAY, PaymentKind.COLLECTION, List.of(PaymentStatus.SUCCESS));
        if (paid.isEmpty()) {
            throw new IllegalStateException("No paid Razorpay payment for order " + r.getOrderId());
        }

        // Idempotent retry: if an earlier run reached Razorpay but its commit was lost, reuse that refund.
        String receipt = "refund-" + r.getId();
        String refundId = paid.stream()
                .flatMap(p -> gateway.findRefundIdByReceipt(p.getProviderPaymentId(), receipt).stream())
                .findFirst()
                .orElseGet(() -> {
                    long paise = RazorpayGateway.toPaise(r.getAmount());
                    return gateway.refund(paymentToRefund(paid, paise), paise, receipt);
                });
        r.setLastError(null);
        r.setStatus(PaymentStatus.SUCCESS);
        r.setReference(refundId);
        if (orders != null) {
            orders.findById(r.getOrderId()).ifPresent(o -> {
                if (o.getStatus() == OrderStatus.CANCELLED) {
                    OrderPaymentStatus prev = o.getPaymentStatus();
                    o.setPaymentStatus(OrderPaymentStatus.REFUNDED);
                    if (auditService != null) {
                        auditService.recordTransition(o, "PAYMENT",
                                prev != null ? prev.name() : null, OrderPaymentStatus.REFUNDED.name(),
                                null, null, "SYSTEM", "Refund processed: " + refundId);
                    }
                }
            });
        }
    }

    /** An order paid twice has two payments; Razorpay refuses a refund larger than what is left of the one named. */
    private String paymentToRefund(List<Payment> paid, long paise) {
        if (paid.size() == 1) {
            return paid.get(0).getProviderPaymentId();
        }
        return paid.stream().map(Payment::getProviderPaymentId)
                .filter(id -> gateway.refundablePaise(id) >= paise)
                .findFirst()
                .orElseThrow(() -> new IllegalStateException("No single payment has enough left for this refund"));
    }

    /** Counts a failed attempt; after MAX_ATTEMPTS the refund is marked FAILED for the owner to resolve. */
    private void recordFailure(Long id, Exception cause) {
        Payment r = payments.findByIdForUpdate(id).orElse(null);
        if (r == null || r.getStatus() != PaymentStatus.PENDING) {
            return;
        }
        int attempts = r.getAttemptCount() + 1;
        r.setAttemptCount(attempts);
        String msg = cause.getMessage() == null ? cause.getClass().getSimpleName() : cause.getMessage();
        r.setLastError(msg.length() > 255 ? msg.substring(0, 255) : msg);
        if (attempts >= MAX_ATTEMPTS) {
            r.setStatus(PaymentStatus.FAILED);
            log.error("Refund {} for order {} FAILED after {} attempts; manual action required",
                    id, r.getOrderId(), attempts, cause);
        } else {
            log.warn("Refund {} attempt {}/{} failed, will retry next run", id, attempts, MAX_ATTEMPTS, cause);
        }
    }
}
