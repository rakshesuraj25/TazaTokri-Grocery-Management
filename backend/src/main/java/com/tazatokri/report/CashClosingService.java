package com.tazatokri.report;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.tazatokri.common.BadRequestException;
import com.tazatokri.common.DuplicateResourceException;
import com.tazatokri.payment.PaymentMethod;
import com.tazatokri.payment.PaymentRepository;
import com.tazatokri.purchase.PurchaseRepository;
import com.tazatokri.sales.SalePaymentMethod;
import com.tazatokri.sales.SaleRepository;

@Service
public class CashClosingService {

    public static final ZoneId IST = ZoneId.of("Asia/Kolkata");
    private static final BigDecimal MAX_AMOUNT = new BigDecimal("9999999.99");

    public record DailyCashTallyResponse(
            LocalDate date,
            String status,
            BigDecimal openingCash,
            BigDecimal suggestedOpeningCash,
            BigDecimal shopCashSales,
            long shopCashBills,
            BigDecimal posUpiSales,
            long posUpiBills,
            BigDecimal codCashCollected,
            long codCashBills,
            BigDecimal codCashSettledToShop,
            BigDecimal codCashPendingSettlement,
            BigDecimal deliveryUpiCollections,
            BigDecimal razorpayCollections,
            BigDecimal cashRefunds,
            BigDecimal digitalRefunds,
            BigDecimal purchaseSpend,
            BigDecimal cashExpenses,
            String expenseNote,
            BigDecimal expectedCash,
            BigDecimal actualCashCounted,
            BigDecimal difference,
            String note,
            String closedBy,
            LocalDateTime closedAt,
            boolean hasTransactions) {}

    public record CloseDayRequest(
            LocalDate date,
            BigDecimal openingCash,
            BigDecimal cashExpenses,
            String expenseNote,
            BigDecimal actualCashCounted,
            String note) {}

    public record ClosedRecord(
            LocalDate date,
            BigDecimal openingCash,
            BigDecimal shopCashSales,
            BigDecimal codCashSettledToShop,
            BigDecimal cashExpenses,
            String expenseNote,
            BigDecimal cashRefunds,
            BigDecimal expectedCash,
            BigDecimal actualCashCounted,
            BigDecimal difference,
            String note,
            String closedBy,
            LocalDateTime closedAt) {}

    private final SaleRepository sales;
    private final PaymentRepository payments;
    private final PurchaseRepository purchases;
    private final CashClosingRepository closings;
    private final Clock clock;

    public CashClosingService(
            SaleRepository sales,
            PaymentRepository payments,
            PurchaseRepository purchases,
            CashClosingRepository closings,
            Clock clock) {
        this.sales = sales;
        this.payments = payments;
        this.purchases = purchases;
        this.closings = closings;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public DailyCashTallyResponse getTally(LocalDate date) {
        LocalDate d = date != null ? date : LocalDate.now(clock.withZone(IST));
        LiveTotals live = queryLiveTotals(d);

        BigDecimal suggestedOpening = closings.findByClosingDate(d.minusDays(1))
                .map(CashClosing::getActualCashCounted)
                .orElseGet(CashClosingService::zero);

        CashClosing closed = closings.findByClosingDate(d).orElse(null);
        if (closed != null) {
            return new DailyCashTallyResponse(
                    d,
                    "CLOSED",
                    closed.getOpeningCash(),
                    suggestedOpening,
                    live.shopCashSales(),
                    live.shopCashBills(),
                    live.posUpiSales(),
                    live.posUpiBills(),
                    live.codCashCollected(),
                    live.codCashBills(),
                    live.codCashSettledToShop(),
                    live.codCashPendingSettlement(),
                    live.deliveryUpiCollections(),
                    live.razorpayCollections(),
                    live.cashRefunds(),
                    live.digitalRefunds(),
                    live.purchaseSpend(),
                    closed.getCashExpenses(),
                    closed.getExpenseNote(),
                    closed.getExpectedCash(),
                    closed.getActualCashCounted(),
                    closed.getDifference(),
                    closed.getNote(),
                    closed.getClosedBy(),
                    closed.getClosedAt(),
                    live.hasTransactions());
        }

        BigDecimal expected = computeExpectedCash(
                suggestedOpening,
                live.shopCashSales(),
                live.codCashSettledToShop(),
                zero(),
                live.cashRefunds());

        return new DailyCashTallyResponse(
                d,
                "OPEN",
                suggestedOpening,
                suggestedOpening,
                live.shopCashSales(),
                live.shopCashBills(),
                live.posUpiSales(),
                live.posUpiBills(),
                live.codCashCollected(),
                live.codCashBills(),
                live.codCashSettledToShop(),
                live.codCashPendingSettlement(),
                live.deliveryUpiCollections(),
                live.razorpayCollections(),
                live.cashRefunds(),
                live.digitalRefunds(),
                live.purchaseSpend(),
                zero(),
                null,
                expected,
                null,
                null,
                null,
                null,
                null,
                live.hasTransactions());
    }

    @Transactional(readOnly = true)
    public List<ClosedRecord> history() {
        return closings.findAllByOrderByClosingDateDesc().stream()
                .map(CashClosingService::toRecord)
                .toList();
    }

    @Transactional
    public DailyCashTallyResponse closeDay(CloseDayRequest req, String ownerPhone) {
        if (req == null) {
            throw new BadRequestException("Closing payload is required");
        }
        LocalDate todayIst = LocalDate.now(clock.withZone(IST));
        LocalDate d = req.date() != null ? req.date() : todayIst;
        if (d.isAfter(todayIst)) {
            throw new BadRequestException("Cannot close a future business date");
        }
        if (closings.existsByClosingDate(d)) {
            throw alreadyClosed(d);
        }

        BigDecimal opening = requireNonNegative(req.openingCash(), "Opening cash");
        BigDecimal expenses = req.cashExpenses() != null
                ? requireNonNegative(req.cashExpenses(), "Cash expenses")
                : zero();
        BigDecimal counted = requireNonNegative(req.actualCashCounted(), "Actual cash counted");

        LiveTotals live = queryLiveTotals(d);
        BigDecimal expected = computeExpectedCash(
                opening,
                live.shopCashSales(),
                live.codCashSettledToShop(),
                expenses,
                live.cashRefunds());
        BigDecimal diff = counted.subtract(expected).setScale(2, RoundingMode.HALF_UP);

        CashClosing closing = new CashClosing();
        closing.setClosingDate(d);
        closing.setOpeningCash(opening);
        closing.setShopCashSales(live.shopCashSales());
        closing.setCodCashSettled(live.codCashSettledToShop());
        closing.setCashExpenses(expenses);
        closing.setExpenseNote(trimToNull(req.expenseNote(), 200));
        closing.setCashRefunds(live.cashRefunds());
        closing.setExpectedCash(expected);
        closing.setActualCashCounted(counted);
        closing.setDifference(diff);
        closing.setNote(trimToNull(req.note(), 300));
        closing.setClosedBy(ownerPhone != null ? ownerPhone : "OWNER");
        closing.setClosedAt(LocalDateTime.now(clock.withZone(IST)));
        try {
            closings.saveAndFlush(closing);
        } catch (DataIntegrityViolationException e) {
            // two devices closed the same day together; the unique date lets only one in
            throw alreadyClosed(d);
        }
        return getTally(d);
    }

    public static BigDecimal computeExpectedCash(
            BigDecimal openingCash,
            BigDecimal shopCashSales,
            BigDecimal codCashSettledToShop,
            BigDecimal cashExpenses,
            BigDecimal cashRefunds) {
        return openingCash
                .add(shopCashSales)
                .add(codCashSettledToShop)
                .subtract(cashExpenses)
                .subtract(cashRefunds)
                .setScale(2, RoundingMode.HALF_UP);
    }

    private LiveTotals queryLiveTotals(LocalDate d) {
        LocalDateTime from = d.atStartOfDay();
        LocalDateTime to = d.plusDays(1).atStartOfDay();

        BigDecimal shopCashSales = zero();
        long shopCashBills = 0;
        BigDecimal posUpiSales = zero();
        long posUpiBills = 0;

        for (SaleRepository.PaymentSummary row : sales.summarizeByPayment(from, to)) {
            if (row.getMethod() == SalePaymentMethod.CASH) {
                shopCashSales = scale(row.getTotal());
                shopCashBills = row.getBills() != null ? row.getBills() : 0L;
            } else if (row.getMethod() == SalePaymentMethod.UPI) {
                posUpiSales = scale(row.getTotal());
                posUpiBills = row.getBills() != null ? row.getBills() : 0L;
            }
        }

        BigDecimal codCashCollected = zero();
        long codCashBills = 0;
        BigDecimal deliveryUpi = zero();
        BigDecimal razorpay = zero();

        for (PaymentRepository.MethodTotal row : payments.sumSuccessfulCollectionsByMethodBetween(from, to)) {
            if (row.getMethod() == PaymentMethod.CASH) {
                codCashCollected = scale(row.getTotal());
                codCashBills = row.getBills() != null ? row.getBills() : 0L;
            } else if (row.getMethod() == PaymentMethod.UPI_QR) {
                deliveryUpi = scale(row.getTotal());
            } else if (row.getMethod() == PaymentMethod.RAZORPAY) {
                razorpay = scale(row.getTotal());
            }
        }

        BigDecimal codSettled = scale(payments.sumCashSettledBetween(from, to));
        BigDecimal codPending = scale(payments.sumPendingCashTotal());
        BigDecimal cashRefunds = scale(payments.sumSuccessfulRefundsByMethodBetween(PaymentMethod.CASH, from, to));
        // everything not paid in cash: UPI and Razorpay
        BigDecimal digitalRefunds = scale(payments.sumSuccessfulRefundsBetween(from, to)).subtract(cashRefunds);
        BigDecimal purchaseSpend = scale(purchases.totalSpendOn(d));

        boolean hasTx = shopCashBills > 0
                || posUpiBills > 0
                || codCashBills > 0
                || codSettled.signum() > 0
                || deliveryUpi.signum() > 0
                || razorpay.signum() > 0
                || cashRefunds.signum() > 0
                || digitalRefunds.signum() > 0
                || purchaseSpend.signum() > 0;

        return new LiveTotals(
                shopCashSales,
                shopCashBills,
                posUpiSales,
                posUpiBills,
                codCashCollected,
                codCashBills,
                codSettled,
                codPending,
                deliveryUpi,
                razorpay,
                cashRefunds,
                digitalRefunds,
                purchaseSpend,
                hasTx);
    }

    private record LiveTotals(
            BigDecimal shopCashSales,
            long shopCashBills,
            BigDecimal posUpiSales,
            long posUpiBills,
            BigDecimal codCashCollected,
            long codCashBills,
            BigDecimal codCashSettledToShop,
            BigDecimal codCashPendingSettlement,
            BigDecimal deliveryUpiCollections,
            BigDecimal razorpayCollections,
            BigDecimal cashRefunds,
            BigDecimal digitalRefunds,
            BigDecimal purchaseSpend,
            boolean hasTransactions) {}

    private static BigDecimal zero() {
        return BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
    }

    private static BigDecimal scale(BigDecimal v) {
        return v == null ? zero() : v.setScale(2, RoundingMode.HALF_UP);
    }

    private static BigDecimal requireNonNegative(BigDecimal value, String label) {
        if (value == null) {
            throw new BadRequestException(label + " is required");
        }
        if (value.signum() < 0) {
            throw new BadRequestException(label + " cannot be negative");
        }
        if (value.compareTo(MAX_AMOUNT) > 0) {
            throw new BadRequestException(label + " is too large");
        }
        return value.setScale(2, RoundingMode.HALF_UP);
    }

    private static String trimToNull(String value, int maxLen) {
        if (value == null || value.isBlank()) return null;
        String trimmed = value.trim();
        return trimmed.length() > maxLen ? trimmed.substring(0, maxLen) : trimmed;
    }

    private static DuplicateResourceException alreadyClosed(LocalDate d) {
        return new DuplicateResourceException("Daily cash closing is already completed for " + d);
    }

    private static ClosedRecord toRecord(CashClosing c) {
        return new ClosedRecord(
                c.getClosingDate(),
                c.getOpeningCash(),
                c.getShopCashSales(),
                c.getCodCashSettled(),
                c.getCashExpenses(),
                c.getExpenseNote(),
                c.getCashRefunds(),
                c.getExpectedCash(),
                c.getActualCashCounted(),
                c.getDifference(),
                c.getNote(),
                c.getClosedBy(),
                c.getClosedAt());
    }
}
