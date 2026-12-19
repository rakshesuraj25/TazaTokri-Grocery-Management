package com.tazatokri.report;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.tazatokri.inventory.InventoryInsightsService;
import com.tazatokri.inventory.StockMovement;
import com.tazatokri.inventory.StockMovementRepository;
import com.tazatokri.inventory.StockoutRisk;
import com.tazatokri.order.CustomerOrder;
import com.tazatokri.order.CustomerOrderRepository;
import com.tazatokri.order.OrderStatus;
import com.tazatokri.payment.PaymentMethod;
import com.tazatokri.payment.PaymentRepository;
import com.tazatokri.purchase.Purchase;
import com.tazatokri.purchase.PurchaseRepository;
import com.tazatokri.purchase.SupplierPayment;
import com.tazatokri.purchase.SupplierPaymentRepository;
import com.tazatokri.sales.SaleItemRepository;
import com.tazatokri.sales.SalePaymentMethod;
import com.tazatokri.sales.SaleRepository;

@Service
public class BusinessOverviewService {

    private static final Logger log = LoggerFactory.getLogger(BusinessOverviewService.class);
    private static final BigDecimal LOW_STOCK_THRESHOLD = new BigDecimal("5");
    private static final BigDecimal HUNDRED = new BigDecimal("100");
    private static final PageRequest TOP_THREE = PageRequest.of(0, 3);

    public record KpiOverview(
            LocalDate date,
            BigDecimal todaySales,
            BigDecimal yesterdaySales,
            BigDecimal salesChangeAmount,
            BigDecimal salesChangePercent,
            long todayOrders,
            long pendingOrders,
            long completedOrders,
            long cancelledOrders,
            BigDecimal averageOrderValue) {}

    public record OrderStatusOverview(
            long pendingConfirmation,
            long confirmed,
            long preparing,
            long outForDelivery,
            long delivered,
            long cancelled) {}

    public record InventoryAlertItem(
            Long vegetableId,
            String name,
            String unit,
            BigDecimal currentStock,
            String alertType,
            BigDecimal daysRemaining,
            BigDecimal suggestedPurchaseQty) {}

    public record TopSellingProduct(
            Long vegetableId,
            String name,
            String unit,
            BigDecimal quantitySold,
            BigDecimal revenue) {}

    public record FinancialOverview(
            BigDecimal todayCashSales,
            BigDecimal todayDigitalSales,
            BigDecimal codCollected,
            BigDecimal codSettledToShop,
            BigDecimal codPendingSettlement,
            BigDecimal supplierOutstandingPayable) {}

    /**
     * Money customers paid today, whichever day they ordered. Rider cash counts when the customer
     * pays it, not when the rider hands it over. Refunds are separate and not taken off the total.
     */
    public record MoneyReceived(
            BigDecimal total,
            BigDecimal shopCash,
            BigDecimal shopUpi,
            BigDecimal riderCash,
            BigDecimal riderUpi,
            BigDecimal online,
            BigDecimal refunded) {}

    public record RecentActivityItem(
            String type,
            String title,
            String subtitle,
            BigDecimal amount,
            LocalDateTime timestamp,
            String link) {}

    public record BusinessOverviewResponse(
            KpiOverview kpis,
            OrderStatusOverview orderStatus,
            List<InventoryAlertItem> inventoryAlerts,
            List<TopSellingProduct> topSellingToday,
            FinancialOverview financials,
            MoneyReceived moneyReceived,
            List<RecentActivityItem> recentActivity) {}

    private record MoneyFigures(FinancialOverview financials, MoneyReceived received) {}

    private record DaySalesAndOrders(
            BigDecimal posCash,
            BigDecimal posUpi,
            BigDecimal totalSales,
            long totalOrders,
            long pendingOrders,
            long completedOrders,
            long cancelledOrders,
            Map<OrderStatus, Long> statusCounts) {}

    private final InventoryInsightsService insightsService;
    private final CustomerOrderRepository orders;
    private final SaleRepository sales;
    private final SaleItemRepository saleItems;
    private final PaymentRepository payments;
    private final PurchaseRepository purchases;
    private final StockMovementRepository movements;
    private final SupplierPaymentRepository supplierPayments;
    private final Clock clock;

    public BusinessOverviewService(
            InventoryInsightsService insightsService,
            CustomerOrderRepository orders,
            SaleRepository sales,
            SaleItemRepository saleItems,
            PaymentRepository payments,
            PurchaseRepository purchases,
            StockMovementRepository movements,
            SupplierPaymentRepository supplierPayments,
            Clock clock) {
        this.insightsService = insightsService;
        this.orders = orders;
        this.sales = sales;
        this.saleItems = saleItems;
        this.payments = payments;
        this.purchases = purchases;
        this.movements = movements;
        this.supplierPayments = supplierPayments;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public BusinessOverviewResponse overview() {
        long startNs = System.nanoTime();
        LocalDate today = LocalDate.now(clock);
        LocalDate yesterday = today.minusDays(1);
        LocalDateTime from = today.atStartOfDay();
        LocalDateTime to = today.plusDays(1).atStartOfDay();
        LocalDateTime yFrom = yesterday.atStartOfDay();

        // Single pass per day: reuse today's sales + order-status aggregation for KPIs, status cards, and financials.
        long t0 = System.nanoTime();
        DaySalesAndOrders todaySummary = summarizeDay(from, to);
        DaySalesAndOrders yesterdaySummary = summarizeDay(yFrom, from);
        long salesOrdersMs = (System.nanoTime() - t0) / 1_000_000L;

        BigDecimal todaySales = todaySummary.totalSales();
        BigDecimal yesterdaySales = yesterdaySummary.totalSales();
        BigDecimal salesChangeAmount = todaySales.subtract(yesterdaySales).setScale(2, RoundingMode.HALF_UP);
        BigDecimal salesChangePercent = yesterdaySales.signum() > 0
                ? salesChangeAmount.multiply(HUNDRED).divide(yesterdaySales, 1, RoundingMode.HALF_UP)
                : null;
        BigDecimal averageOrderValue = todaySummary.totalOrders() == 0
                ? scale(BigDecimal.ZERO)
                : todaySales.divide(BigDecimal.valueOf(todaySummary.totalOrders()), 2, RoundingMode.HALF_UP);

        KpiOverview kpis = new KpiOverview(
                today,
                todaySales,
                yesterdaySales,
                salesChangeAmount,
                salesChangePercent,
                todaySummary.totalOrders(),
                todaySummary.pendingOrders(),
                todaySummary.completedOrders(),
                todaySummary.cancelledOrders(),
                averageOrderValue);

        Map<OrderStatus, Long> statusCounts = todaySummary.statusCounts();
        OrderStatusOverview orderStatus = new OrderStatusOverview(
                statusCounts.getOrDefault(OrderStatus.PLACED, 0L),
                statusCounts.getOrDefault(OrderStatus.CONFIRMED, 0L),
                statusCounts.getOrDefault(OrderStatus.PACKED, 0L),
                statusCounts.getOrDefault(OrderStatus.OUT_FOR_DELIVERY, 0L),
                statusCounts.getOrDefault(OrderStatus.DELIVERED, 0L),
                statusCounts.getOrDefault(OrderStatus.CANCELLED, 0L));

        // Single insights pass provides both inventory alerts and active-vegetable unit lookup.
        long t1 = System.nanoTime();
        InventoryInsightsService.InventoryInsightsDashboard insights = insightsService.getDashboard(7);
        long insightsMs = (System.nanoTime() - t1) / 1_000_000L;

        Map<Long, String> unitByVegId = new HashMap<>();
        List<InventoryAlertItem> alerts = new ArrayList<>();
        for (InventoryInsightsService.ProductDemandInsight p : insights.products()) {
            unitByVegId.put(p.vegetableId(), p.unit() != null ? p.unit() : "KG");
            BigDecimal stock = p.currentStock() != null ? p.currentStock() : BigDecimal.ZERO;
            String alertType = resolveAlertType(stock, p.stockoutRisk());
            if (alertType != null) {
                alerts.add(new InventoryAlertItem(
                        p.vegetableId(),
                        p.name(),
                        p.unit(),
                        stock,
                        alertType,
                        p.daysRemaining(),
                        p.suggestedPurchaseQty()));
            }
        }
        alerts.sort(Comparator.comparingInt(BusinessOverviewService::alertPriority)
                .thenComparing(InventoryAlertItem::currentStock));
        if (alerts.size() > 10) {
            alerts = alerts.subList(0, 10);
        }

        long t2 = System.nanoTime();
        List<TopSellingProduct> topSellingToday = buildTopSellingToday(from, to, unitByVegId);
        long topSellingMs = (System.nanoTime() - t2) / 1_000_000L;

        long t3 = System.nanoTime();
        MoneyFigures money = buildMoneyFigures(from, to, todaySummary);
        long financialsMs = (System.nanoTime() - t3) / 1_000_000L;

        long t4 = System.nanoTime();
        List<RecentActivityItem> activity = buildRecentActivity(today);
        long recentActivityMs = (System.nanoTime() - t4) / 1_000_000L;

        long totalMs = (System.nanoTime() - startNs) / 1_000_000L;
        log.info("Overview timing: salesOrdersMs={} insightsMs={} topSellingMs={} financialsMs={} recentActivityMs={} totalMs={}",
                salesOrdersMs, insightsMs, topSellingMs, financialsMs, recentActivityMs, totalMs);

        return new BusinessOverviewResponse(
                kpis,
                orderStatus,
                alerts,
                topSellingToday,
                money.financials(),
                money.received(),
                activity);
    }

    private DaySalesAndOrders summarizeDay(LocalDateTime from, LocalDateTime to) {
        BigDecimal posCash = scale(BigDecimal.ZERO);
        long posCashBills = 0;
        BigDecimal posUpi = scale(BigDecimal.ZERO);
        long posUpiBills = 0;
        for (SaleRepository.PaymentSummary row : sales.summarizeByPayment(from, to)) {
            if (row.getMethod() == SalePaymentMethod.CASH) {
                posCash = scale(row.getTotal());
                posCashBills = row.getBills() != null ? row.getBills() : 0L;
            } else if (row.getMethod() == SalePaymentMethod.UPI) {
                posUpi = scale(row.getTotal());
                posUpiBills = row.getBills() != null ? row.getBills() : 0L;
            }
        }

        Map<OrderStatus, Long> statusCounts = new HashMap<>();
        long deliveredOrders = 0;
        long pendingOrders = 0;
        long cancelledOrders = 0;
        long onlineValidOrders = 0;
        BigDecimal onlineValidTotal = scale(BigDecimal.ZERO);

        for (CustomerOrderRepository.StatusSummary s : orders.summarizeByStatusBetween(from, to)) {
            long cnt = s.getCnt() != null ? s.getCnt() : 0L;
            BigDecimal amt = scale(s.getTotal());
            statusCounts.put(s.getStatus(), cnt);
            if (s.getStatus() == OrderStatus.CANCELLED) {
                cancelledOrders += cnt;
            } else if (s.getStatus() == OrderStatus.PENDING_PAYMENT) {
                pendingOrders += cnt;
            } else {
                onlineValidOrders += cnt;
                onlineValidTotal = onlineValidTotal.add(amt);
                if (s.getStatus() == OrderStatus.DELIVERED) {
                    deliveredOrders += cnt;
                } else {
                    pendingOrders += cnt;
                }
            }
        }

        BigDecimal totalSales = posCash.add(posUpi).add(onlineValidTotal).setScale(2, RoundingMode.HALF_UP);
        long totalOrders = posCashBills + posUpiBills + onlineValidOrders;
        return new DaySalesAndOrders(
                posCash,
                posUpi,
                totalSales,
                totalOrders,
                pendingOrders,
                deliveredOrders,
                cancelledOrders,
                statusCounts);
    }

    private List<TopSellingProduct> buildTopSellingToday(
            LocalDateTime from, LocalDateTime to, Map<Long, String> unitByVegId) {
        Map<Long, ProductAgg> productAgg = new LinkedHashMap<>();
        for (SaleItemRepository.TopItem item : saleItems.topItems(from, to)) {
            productAgg.computeIfAbsent(item.getVegetableId(), id -> new ProductAgg(id, item.getName()))
                    .add(item.getQty(), item.getRevenue());
        }
        for (CustomerOrderRepository.OrderItemSummary item : orders.summarizeValidOrderItemsBetween(from, to)) {
            productAgg.computeIfAbsent(item.getVegetableId(), id -> new ProductAgg(id, item.getName()))
                    .add(item.getQty(), item.getRevenue());
        }

        return productAgg.values().stream()
                .map(a -> new TopSellingProduct(
                        a.id,
                        a.name,
                        unitByVegId.getOrDefault(a.id, "KG"),
                        a.qty.setScale(3, RoundingMode.HALF_UP),
                        a.revenue.setScale(2, RoundingMode.HALF_UP)))
                .sorted(Comparator.comparing(TopSellingProduct::quantitySold).reversed())
                .limit(5)
                .toList();
    }

    private MoneyFigures buildMoneyFigures(LocalDateTime from, LocalDateTime to, DaySalesAndOrders todaySummary) {
        BigDecimal codCollected = scale(BigDecimal.ZERO);
        BigDecimal deliveryUpi = scale(BigDecimal.ZERO);
        BigDecimal razorpay = scale(BigDecimal.ZERO);

        for (PaymentRepository.MethodTotal row : payments.sumSuccessfulCollectionsByMethodBetween(from, to)) {
            BigDecimal amt = scale(row.getTotal());
            if (row.getMethod() == PaymentMethod.CASH) {
                codCollected = amt;
            } else if (row.getMethod() == PaymentMethod.UPI_QR) {
                deliveryUpi = amt;
            } else if (row.getMethod() == PaymentMethod.RAZORPAY) {
                razorpay = amt;
            }
        }

        BigDecimal codSettledToShop = scale(payments.sumCashSettledBetween(from, to));
        BigDecimal codPendingSettlement = scale(payments.sumPendingCashTotal());
        BigDecimal cashCollections = todaySummary.posCash().add(codSettledToShop).setScale(2, RoundingMode.HALF_UP);
        BigDecimal upiDigitalCollections = todaySummary.posUpi().add(deliveryUpi).add(razorpay)
                .setScale(2, RoundingMode.HALF_UP);

        BigDecimal totalPurchases = scale(purchases.sumAllCompletedPurchases());
        BigDecimal totalPayments = scale(supplierPayments.sumAllPayments());
        BigDecimal supplierPayable = totalPurchases.subtract(totalPayments).setScale(2, RoundingMode.HALF_UP);

        MoneyReceived received = new MoneyReceived(
                todaySummary.posCash().add(codCollected).add(upiDigitalCollections),
                todaySummary.posCash(),
                todaySummary.posUpi(),
                codCollected,
                deliveryUpi,
                razorpay,
                scale(payments.sumSuccessfulRefundsBetween(from, to)));

        FinancialOverview financials = new FinancialOverview(
                cashCollections,
                upiDigitalCollections,
                codCollected,
                codSettledToShop,
                codPendingSettlement,
                supplierPayable);
        return new MoneyFigures(financials, received);
    }

    private List<RecentActivityItem> buildRecentActivity(LocalDate today) {
        List<RecentActivityItem> items = new ArrayList<>();

        List<CustomerOrder> recentOrders = orders.findRecentValidOrders(
                today.minusDays(2).atStartOfDay(), today.plusDays(1).atStartOfDay(), TOP_THREE);
        for (CustomerOrder o : recentOrders) {
            items.add(new RecentActivityItem(
                    "ORDER",
                    "Order #" + o.getId(),
                    o.getStatus().name().replace('_', ' '),
                    scale(o.getFinalTotal() != null ? o.getFinalTotal() : o.getEstimatedTotal()),
                    o.getCreatedAt(),
                    "/staff/orders/" + o.getId()));
        }

        List<Purchase> recentPurchases = purchases.findTop3ByOrderByPurchaseDateDescIdDesc();
        for (Purchase p : recentPurchases) {
            items.add(new RecentActivityItem(
                    "PURCHASE",
                    "Purchase #" + p.getId() + " (" + p.getSupplier().getName() + ")",
                    p.getStatus().name(),
                    scale(p.getTotalCost()),
                    p.getCreatedAt(),
                    "/staff/purchases/" + p.getId()));
        }

        List<StockMovement> recentMovements = movements.findTop3ByOrderByIdDesc();
        for (StockMovement m : recentMovements) {
            items.add(new RecentActivityItem(
                    "STOCK",
                    m.getVegetable().getNameEn() + " (" + m.getType().name() + ")",
                    m.getQuantity().toPlainString() + " " + m.getVegetable().getBaseUnit().name(),
                    null,
                    m.getCreatedAt(),
                    "/staff/stock"));
        }

        List<SupplierPayment> recentSupplierPayments = supplierPayments.findTop3ByOrderByIdDesc();
        for (SupplierPayment sp : recentSupplierPayments) {
            items.add(new RecentActivityItem(
                    "SUPPLIER_PAYMENT",
                    "Paid " + sp.getSupplier().getName(),
                    sp.getPaymentMethod().name().replace('_', ' '),
                    scale(sp.getAmount()),
                    sp.getCreatedAt(),
                    "/staff/suppliers/" + sp.getSupplier().getId()));
        }

        items.sort(Comparator.comparing(RecentActivityItem::timestamp,
                Comparator.nullsLast(Comparator.reverseOrder())));
        return items.size() > 8 ? items.subList(0, 8) : items;
    }

    private static String resolveAlertType(BigDecimal stock, StockoutRisk risk) {
        if (stock.signum() <= 0) {
            return "OUT_OF_STOCK";
        }
        if (risk == StockoutRisk.CRITICAL) {
            return "CRITICAL_RISK";
        }
        if (risk == StockoutRisk.HIGH) {
            return "HIGH_RISK";
        }
        if (stock.compareTo(LOW_STOCK_THRESHOLD) <= 0) {
            return "LOW_STOCK";
        }
        return null;
    }

    private static int alertPriority(InventoryAlertItem item) {
        return switch (item.alertType()) {
            case "OUT_OF_STOCK" -> 0;
            case "CRITICAL_RISK" -> 1;
            case "HIGH_RISK" -> 2;
            default -> 3;
        };
    }

    private static BigDecimal scale(BigDecimal v) {
        return (v == null ? BigDecimal.ZERO : v).setScale(2, RoundingMode.HALF_UP);
    }

    private static final class ProductAgg {
        final Long id;
        final String name;
        BigDecimal qty = BigDecimal.ZERO;
        BigDecimal revenue = BigDecimal.ZERO;

        ProductAgg(Long id, String name) {
            this.id = id;
            this.name = name;
        }

        void add(BigDecimal q, BigDecimal r) {
            if (q != null) qty = qty.add(q);
            if (r != null) revenue = revenue.add(r);
        }
    }
}
