package com.tazatokri;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.lang.reflect.InvocationHandler;
import java.lang.reflect.Proxy;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.TreeMap;

import org.junit.jupiter.api.Test;
import org.springframework.security.access.prepost.PreAuthorize;

import com.tazatokri.common.BadRequestException;
import com.tazatokri.common.DuplicateResourceException;
import com.tazatokri.payment.PaymentMethod;
import com.tazatokri.payment.PaymentRepository;
import com.tazatokri.purchase.PurchaseRepository;
import com.tazatokri.report.CashClosing;
import com.tazatokri.report.CashClosingController;
import com.tazatokri.report.CashClosingRepository;
import com.tazatokri.report.CashClosingService;
import com.tazatokri.report.CashClosingService.CloseDayRequest;
import com.tazatokri.report.CashClosingService.DailyCashTallyResponse;
import com.tazatokri.sales.SalePaymentMethod;
import com.tazatokri.sales.SaleRepository;

class CashClosingTests {

    private static final ZoneId IST = ZoneId.of("Asia/Kolkata");

    @SuppressWarnings("unchecked")
    private static <T> T proxy(Class<T> iface, InvocationHandler handler) {
        return (T) Proxy.newProxyInstance(iface.getClassLoader(), new Class<?>[] { iface }, handler);
    }

    /** The database table, as a map: it outlives the service, the way rows outlive a restart. */
    private static CashClosingRepository table(Map<LocalDate, CashClosing> rows) {
        return proxy(CashClosingRepository.class, (p, m, a) -> switch (m.getName()) {
            case "findByClosingDate" -> Optional.ofNullable(rows.get((LocalDate) a[0]));
            case "existsByClosingDate" -> rows.containsKey((LocalDate) a[0]);
            case "findAllByOrderByClosingDateDesc" -> rows.values().stream()
                    .sorted(Comparator.comparing(CashClosing::getClosingDate).reversed()).toList();
            case "saveAndFlush" -> {
                CashClosing row = (CashClosing) a[0];
                rows.put(row.getClosingDate(), row);
                yield row;
            }
            default -> throw new UnsupportedOperationException(m.getName());
        });
    }

    private CashClosingService buildService(Map<LocalDate, CashClosing> rows, Clock clock) {
        SaleRepository sales = proxy(SaleRepository.class, (p, m, a) -> {
            if ("summarizeByPayment".equals(m.getName())) {
                SaleRepository.PaymentSummary cash = proxy(SaleRepository.PaymentSummary.class, (p2, m2, a2) ->
                        switch (m2.getName()) {
                            case "getMethod" -> SalePaymentMethod.CASH;
                            case "getBills" -> 5L;
                            case "getTotal" -> new BigDecimal("1200.00");
                            default -> null;
                        });
                SaleRepository.PaymentSummary upi = proxy(SaleRepository.PaymentSummary.class, (p2, m2, a2) ->
                        switch (m2.getName()) {
                            case "getMethod" -> SalePaymentMethod.UPI;
                            case "getBills" -> 3L;
                            case "getTotal" -> new BigDecimal("850.00");
                            default -> null;
                        });
                return List.of(cash, upi);
            }
            return List.of();
        });

        PaymentRepository payments = proxy(PaymentRepository.class, (p, m, a) -> switch (m.getName()) {
            case "sumSuccessfulCollectionsByMethodBetween" -> List.of(
                    proxy(PaymentRepository.MethodTotal.class, (p2, m2, a2) -> switch (m2.getName()) {
                        case "getMethod" -> PaymentMethod.CASH;
                        case "getBills" -> 4L;
                        case "getTotal" -> new BigDecimal("900.00"); // collected by riders today
                        default -> null;
                    }),
                    proxy(PaymentRepository.MethodTotal.class, (p2, m2, a2) -> switch (m2.getName()) {
                        case "getMethod" -> PaymentMethod.UPI_QR;
                        case "getBills" -> 2L;
                        case "getTotal" -> new BigDecimal("400.00");
                        default -> null;
                    }),
                    proxy(PaymentRepository.MethodTotal.class, (p2, m2, a2) -> switch (m2.getName()) {
                        case "getMethod" -> PaymentMethod.RAZORPAY;
                        case "getBills" -> 1L;
                        case "getTotal" -> new BigDecimal("350.00");
                        default -> null;
                    }));
            case "sumCashSettledBetween" -> new BigDecimal("600.00"); // only Rs 600 settled to shop drawer
            case "sumPendingCashTotal" -> new BigDecimal("300.00");   // Rs 300 still held by rider
            case "sumSuccessfulRefundsByMethodBetween" ->
                a[0] == PaymentMethod.CASH ? new BigDecimal("50.00") : new BigDecimal("100.00");
            case "sumSuccessfulRefundsBetween" -> new BigDecimal("175.00");   // cash 50 + Razorpay 100 + UPI 25
            default -> null;
        });

        PurchaseRepository purchases = proxy(PurchaseRepository.class, (p, m, a) -> {
            if ("totalSpendOn".equals(m.getName())) {
                return new BigDecimal("2500.00");
            }
            return null;
        });

        return new CashClosingService(sales, payments, purchases, table(rows), clock);
    }

    @Test
    void controllerEnforcesOwnerRoleOnly() {
        PreAuthorize ann = CashClosingController.class.getAnnotation(PreAuthorize.class);
        assertNotNull(ann);
        assertEquals("hasRole('OWNER')", ann.value());
    }

    @Test
    void calculatesExpectedCashExcludingUnsettledCodAndDigitalPayments() {
        Instant nowIst = ZonedDateTime.of(2026, 11, 21, 20, 15, 0, 0, IST).toInstant();
        Clock clock = Clock.fixed(nowIst, IST);
        CashClosingService service = buildService(new TreeMap<>(), clock);

        LocalDate today = LocalDate.of(2026, 11, 21);
        DailyCashTallyResponse openTally = service.getTally(today);
        assertEquals("OPEN", openTally.status());
        assertEquals(new BigDecimal("1200.00"), openTally.shopCashSales());
        assertEquals(new BigDecimal("850.00"), openTally.posUpiSales());
        assertEquals(new BigDecimal("900.00"), openTally.codCashCollected());
        assertEquals(new BigDecimal("600.00"), openTally.codCashSettledToShop());
        assertEquals(new BigDecimal("300.00"), openTally.codCashPendingSettlement());
        assertEquals(new BigDecimal("400.00"), openTally.deliveryUpiCollections());
        assertEquals(new BigDecimal("350.00"), openTally.razorpayCollections());
        assertEquals(new BigDecimal("50.00"), openTally.cashRefunds());
        assertEquals(new BigDecimal("125.00"), openTally.digitalRefunds(), "UPI refunds count as digital");
        assertTrue(openTally.hasTransactions());

        // Expected cash = 500 (opening) + 1200 (shop cash) + 600 (COD settled) - 150 (expenses) - 50 (cash refund) = 2100.00
        // Actual counted = 2050.00 -> Difference = -50.00 (short)
        DailyCashTallyResponse closed = service.closeDay(
                new CloseDayRequest(
                        today,
                        new BigDecimal("500.00"),
                        new BigDecimal("150.00"),
                        "Ice & bags",
                        new BigDecimal("2050.00"),
                        "Rs 50 short"),
                "9999999999");

        assertEquals("CLOSED", closed.status());
        assertEquals(new BigDecimal("2100.00"), closed.expectedCash());
        assertEquals(new BigDecimal("2050.00"), closed.actualCashCounted());
        assertEquals(new BigDecimal("-50.00"), closed.difference());
        assertEquals("9999999999", closed.closedBy());
    }

    @Test
    void preventsDuplicateClosingRejectsFutureDatesAndPersistsCarryForward() {
        Instant nowIst = ZonedDateTime.of(2026, 11, 21, 21, 0, 0, 0, IST).toInstant();
        Clock clock = Clock.fixed(nowIst, IST);
        Map<LocalDate, CashClosing> rows = new TreeMap<>();

        CashClosingService service = buildService(rows, clock);
        LocalDate today = LocalDate.of(2026, 11, 21);

        service.closeDay(
                new CloseDayRequest(
                        today,
                        new BigDecimal("300.00"),
                        new BigDecimal("100.00"),
                        "Transport",
                        new BigDecimal("1960.00"),
                        null),
                "9999999999");

        // Duplicate close rejected
        assertThrows(DuplicateResourceException.class, () -> service.closeDay(
                new CloseDayRequest(
                        today,
                        new BigDecimal("300.00"),
                        BigDecimal.ZERO,
                        null,
                        new BigDecimal("1960.00"),
                        null),
                "9999999999"));

        // An amount with extra digits typed by mistake is refused with a clear message
        assertThrows(BadRequestException.class, () -> service.closeDay(
                new CloseDayRequest(today.minusDays(1), BigDecimal.ZERO, BigDecimal.ZERO, null,
                        new BigDecimal("10000000.00"), null),
                "9999999999"));

        // Future date rejected
        assertThrows(BadRequestException.class, () -> service.closeDay(
                new CloseDayRequest(
                        today.plusDays(1),
                        BigDecimal.ZERO,
                        BigDecimal.ZERO,
                        null,
                        BigDecimal.ZERO,
                        null),
                "9999999999"));

        // A new service (as after a restart) still sees the closing; verify next day suggested opening cash
        Clock nextDayClock = Clock.fixed(
                ZonedDateTime.of(2026, 11, 22, 9, 0, 0, 0, IST).toInstant(), IST);
        CashClosingService reloaded = buildService(rows, nextDayClock);
        assertEquals(1, reloaded.history().size());
        DailyCashTallyResponse nextDay = reloaded.getTally(today.plusDays(1));
        assertEquals("OPEN", nextDay.status());
        assertEquals(new BigDecimal("1960.00"), nextDay.suggestedOpeningCash());
    }
}
