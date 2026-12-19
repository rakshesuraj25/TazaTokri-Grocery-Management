package com.tazatokri;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.lang.reflect.InvocationHandler;
import java.lang.reflect.Method;
import java.lang.reflect.Proxy;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;

import org.junit.jupiter.api.Test;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.test.util.ReflectionTestUtils;

import com.tazatokri.catalog.UnitType;
import com.tazatokri.catalog.Vegetable;
import com.tazatokri.catalog.VegetableRepository;
import com.tazatokri.inventory.InventoryInsightsService;
import com.tazatokri.inventory.MovementType;
import com.tazatokri.inventory.StockMovement;
import com.tazatokri.inventory.StockMovementRepository;
import com.tazatokri.order.CustomerOrder;
import com.tazatokri.order.CustomerOrderRepository;
import com.tazatokri.order.OrderStatus;
import com.tazatokri.payment.PaymentMethod;
import com.tazatokri.payment.PaymentRepository;
import com.tazatokri.purchase.Purchase;
import com.tazatokri.purchase.PurchaseItemRepository;
import com.tazatokri.purchase.PurchaseRepository;
import com.tazatokri.purchase.PurchaseStatus;
import com.tazatokri.purchase.Supplier;
import com.tazatokri.purchase.SupplierPayment;
import com.tazatokri.purchase.SupplierPaymentMethod;
import com.tazatokri.purchase.SupplierPaymentRepository;
import com.tazatokri.report.BusinessOverviewService;
import com.tazatokri.report.ReportController;
import com.tazatokri.sales.SaleItemRepository;
import com.tazatokri.sales.SalePaymentMethod;
import com.tazatokri.sales.SaleRepository;

class BusinessOverviewTests {

    private static final ZoneId IST = ZoneId.of("Asia/Kolkata");
    private static final Clock FIXED_CLOCK = Clock.fixed(Instant.parse("2026-11-21T10:00:00Z"), IST);

    @SuppressWarnings("unchecked")
    private static <T> T proxy(Class<T> iface, InvocationHandler handler) {
        return (T) Proxy.newProxyInstance(iface.getClassLoader(), new Class<?>[] { iface }, handler);
    }

    @Test
    void aggregatesOverviewKpisOrdersFinancialsAlertsTopProductsAndIstBoundaries() throws Exception {
        LocalDate today = LocalDate.of(2026, 11, 21);
        LocalDateTime todayStart = today.atStartOfDay();

        Vegetable tomato = new Vegetable();
        tomato.setId(1L);
        tomato.setNameEn("Tomato");
        tomato.setBaseUnit(UnitType.KG);
        tomato.setActive(true);

        SaleRepository saleRepo = proxy(SaleRepository.class, (p, m, a) -> switch (m.getName()) {
            case "summarizeByPayment" -> {
                LocalDateTime from = (LocalDateTime) a[0];
                if (from.equals(todayStart)) {
                    yield List.of(proxy(SaleRepository.PaymentSummary.class, (p2, m2, a2) -> switch (m2.getName()) {
                        case "getMethod" -> SalePaymentMethod.CASH;
                        case "getBills" -> 2L;
                        case "getTotal" -> new BigDecimal("600.00");
                        default -> null;
                    }), proxy(SaleRepository.PaymentSummary.class, (p2, m2, a2) -> switch (m2.getName()) {
                        case "getMethod" -> SalePaymentMethod.UPI;
                        case "getBills" -> 1L;
                        case "getTotal" -> new BigDecimal("120.00");
                        default -> null;
                    }));
                }
                yield List.of(proxy(SaleRepository.PaymentSummary.class, (p2, m2, a2) -> switch (m2.getName()) {
                    case "getMethod" -> SalePaymentMethod.CASH;
                    case "getBills" -> 1L;
                    case "getTotal" -> new BigDecimal("400.00");
                    default -> null;
                }));
            }
            case "summarizeDailySalesBetween" -> List.of();
            case "totalItemsSoldBetween" -> new BigDecimal("15.000");
            default -> throw new UnsupportedOperationException("SaleRepository." + m.getName());
        });

        SaleItemRepository saleItemRepo = proxy(SaleItemRepository.class, (p, m, a) -> switch (m.getName()) {
            case "topItems" -> List.of(new SaleItemRepository.TopItem() {
                @Override public Long getVegetableId() { return 1L; }
                @Override public String getName() { return "Tomato"; }
                @Override public BigDecimal getQty() { return new BigDecimal("15.000"); }
                @Override public BigDecimal getRevenue() { return new BigDecimal("600.00"); }
            });
            case "summarizeShopSalesBetween" -> List.of();
            default -> throw new UnsupportedOperationException("SaleItemRepository." + m.getName());
        });

        CustomerOrderRepository orderRepo = proxy(CustomerOrderRepository.class, (p, m, a) -> switch (m.getName()) {
            case "findRecentValidOrders" -> List.of();
            case "summarizeByStatusBetween" -> List.of(
                    statusRow(OrderStatus.PLACED, 2L, "500.00"),
                    statusRow(OrderStatus.CONFIRMED, 1L, "250.00"),
                    statusRow(OrderStatus.PACKED, 1L, "200.00"),
                    statusRow(OrderStatus.OUT_FOR_DELIVERY, 1L, "300.00"),
                    statusRow(OrderStatus.DELIVERED, 3L, "900.00"),
                    statusRow(OrderStatus.CANCELLED, 1L, "150.00")
            );
            case "summarizeDailyValidOrdersBetween", "summarizeValidOrderItemsBetween",
                 "summarizeValidOrderDemandBetween" -> List.of();
            default -> throw new UnsupportedOperationException("CustomerOrderRepository." + m.getName());
        });

        PaymentRepository paymentRepo = proxy(PaymentRepository.class, (p, m, a) -> switch (m.getName()) {
            case "sumSuccessfulCollectionsByMethodBetween" -> List.of(
                    proxy(PaymentRepository.MethodTotal.class, (p2, m2, a2) -> switch (m2.getName()) {
                        case "getMethod" -> PaymentMethod.RAZORPAY;
                        case "getBills" -> 1L;
                        case "getTotal" -> new BigDecimal("500.00");
                        default -> null;
                    }),
                    proxy(PaymentRepository.MethodTotal.class, (p2, m2, a2) -> switch (m2.getName()) {
                        case "getMethod" -> PaymentMethod.CASH;
                        case "getBills" -> 2L;
                        case "getTotal" -> new BigDecimal("400.00");
                        default -> null;
                    }),
                    proxy(PaymentRepository.MethodTotal.class, (p2, m2, a2) -> switch (m2.getName()) {
                        case "getMethod" -> PaymentMethod.UPI_QR;
                        case "getBills" -> 1L;
                        case "getTotal" -> new BigDecimal("80.00");
                        default -> null;
                    }));
            case "sumCashSettledBetween" -> new BigDecimal("250.00");
            case "sumPendingCashTotal" -> new BigDecimal("150.00");
            case "sumSuccessfulRefundsBetween" -> new BigDecimal("75.00");
            default -> throw new UnsupportedOperationException("PaymentRepository." + m.getName());
        });

        PurchaseRepository purchaseRepo = proxy(PurchaseRepository.class, (p, m, a) -> switch (m.getName()) {
            case "totalSpendBetween" -> BigDecimal.ZERO;
            case "findTop3ByOrderByPurchaseDateDescIdDesc" -> List.of();
            case "sumAllCompletedPurchases" -> new BigDecimal("1000.00");
            default -> throw new UnsupportedOperationException("PurchaseRepository." + m.getName());
        });

        SupplierPaymentRepository supplierPayRepo = proxy(SupplierPaymentRepository.class, (p, m, a) -> switch (m.getName()) {
            case "findTop3ByOrderByIdDesc" -> List.of();
            case "sumAllPayments" -> new BigDecimal("350.00");
            default -> throw new UnsupportedOperationException("SupplierPaymentRepository." + m.getName());
        });

        VegetableRepository vegRepo = proxy(VegetableRepository.class, (p, m, a) -> switch (m.getName()) {
            case "findByActiveTrueOrderByNameEnAsc" -> List.of(tomato);
            default -> throw new UnsupportedOperationException(m.getName());
        });

        StockMovementRepository movRepo = proxy(StockMovementRepository.class, (p, m, a) -> switch (m.getName()) {
            case "stockOfActiveVegetables", "stockForVegetables" -> List.of(new StockMovementRepository.VegetableQty() {
                @Override public Long getVegetableId() { return 1L; }
                @Override public String getName() { return "Tomato"; }
                @Override public BigDecimal getQty() { return BigDecimal.ZERO; }
            });
            case "wastageBetween" -> List.of();
            case "findTop3ByOrderByIdDesc" -> List.of();
            default -> throw new UnsupportedOperationException("StockMovementRepository." + m.getName());
        });

        PurchaseItemRepository purItemRepo = proxy(PurchaseItemRepository.class, (p, m, a) -> switch (m.getName()) {
            case "summarizeForVegetables" -> List.of();
            default -> throw new UnsupportedOperationException(m.getName());
        });

        InventoryInsightsService insightsService = new InventoryInsightsService(
                vegRepo, movRepo, orderRepo, saleItemRepo, purItemRepo, FIXED_CLOCK);

        BusinessOverviewService overviewService = new BusinessOverviewService(
                insightsService, orderRepo, saleRepo, saleItemRepo,
                paymentRepo, purchaseRepo, movRepo, supplierPayRepo, FIXED_CLOCK);

        BusinessOverviewService.BusinessOverviewResponse res = overviewService.overview();

        // KPIs & comparison (today = 720 POS + 2150 online = 2870; yesterday = 400 POS + 2150 online = 2550)
        assertEquals(today, res.kpis().date());
        assertEquals(new BigDecimal("2870.00"), res.kpis().todaySales());
        assertEquals(new BigDecimal("2550.00"), res.kpis().yesterdaySales());
        assertEquals(new BigDecimal("320.00"), res.kpis().salesChangeAmount());
        assertEquals(new BigDecimal("12.5"), res.kpis().salesChangePercent());

        // Order status counts
        assertEquals(2L, res.orderStatus().pendingConfirmation());
        assertEquals(1L, res.orderStatus().confirmed());
        assertEquals(1L, res.orderStatus().preparing());
        assertEquals(1L, res.orderStatus().outForDelivery());
        assertEquals(3L, res.orderStatus().delivered());
        assertEquals(1L, res.orderStatus().cancelled());

        // Financials (cashCollections = 600 POS + 250 COD settled = 850; 150 pending COD separate)
        assertEquals(new BigDecimal("850.00"), res.financials().todayCashSales());
        assertEquals(new BigDecimal("700.00"), res.financials().todayDigitalSales());
        assertEquals(new BigDecimal("400.00"), res.financials().codCollected());
        assertEquals(new BigDecimal("250.00"), res.financials().codSettledToShop());
        assertEquals(new BigDecimal("150.00"), res.financials().codPendingSettlement());
        assertEquals(new BigDecimal("650.00"), res.financials().supplierOutstandingPayable());

        // Money received: rider cash counts in full when collected (400), not when settled (250);
        // the refund is reported but not taken off
        BusinessOverviewService.MoneyReceived money = res.moneyReceived();
        assertEquals(new BigDecimal("1700.00"), money.total());
        assertEquals(new BigDecimal("600.00"), money.shopCash());
        assertEquals(new BigDecimal("120.00"), money.shopUpi());
        assertEquals(new BigDecimal("400.00"), money.riderCash());
        assertEquals(new BigDecimal("80.00"), money.riderUpi());
        assertEquals(new BigDecimal("500.00"), money.online());
        assertEquals(new BigDecimal("75.00"), money.refunded());

        // Top selling today with unit
        assertEquals(1, res.topSellingToday().size());
        assertEquals("Tomato", res.topSellingToday().get(0).name());
        assertEquals("KG", res.topSellingToday().get(0).unit());
        assertEquals(new BigDecimal("15.000"), res.topSellingToday().get(0).quantitySold());

        // Inventory alert (Tomato has 0 stock -> OUT_OF_STOCK)
        assertEquals(1, res.inventoryAlerts().size());
        assertEquals("OUT_OF_STOCK", res.inventoryAlerts().get(0).alertType());

        // OWNER authorization check
        Method overviewMethod = ReportController.class.getMethod("overview");
        assertNotNull(overviewMethod.getAnnotation(PreAuthorize.class));
        assertEquals("hasRole('OWNER')", overviewMethod.getAnnotation(PreAuthorize.class).value());
    }

    @Test
    void omitsPercentChangeWhenYesterdaySalesIsZero() {
        SaleRepository saleRepo = proxy(SaleRepository.class, (p, m, a) -> switch (m.getName()) {
            case "summarizeByPayment", "summarizeDailySalesBetween" -> List.of();
            case "totalItemsSoldBetween" -> BigDecimal.ZERO;
            default -> throw new UnsupportedOperationException(m.getName());
        });
        SaleItemRepository saleItemRepo = proxy(SaleItemRepository.class, (p, m, a) -> List.of());
        CustomerOrderRepository orderRepo = proxy(CustomerOrderRepository.class, (p, m, a) -> List.of());
        PaymentRepository paymentRepo = proxy(PaymentRepository.class, (p, m, a) -> switch (m.getName()) {
            case "sumCashSettledBetween", "sumPendingCashTotal", "sumSuccessfulRefundsBetween" -> BigDecimal.ZERO;
            default -> List.of();
        });
        PurchaseRepository purchaseRepo = proxy(PurchaseRepository.class, (p, m, a) -> switch (m.getName()) {
            case "totalSpendBetween", "sumAllCompletedPurchases" -> BigDecimal.ZERO;
            case "findTop3ByOrderByPurchaseDateDescIdDesc" -> List.of();
            default -> List.of();
        });
        SupplierPaymentRepository supplierPayRepo = proxy(SupplierPaymentRepository.class, (p, m, a) -> switch (m.getName()) {
            case "sumAllPayments" -> BigDecimal.ZERO;
            default -> List.of();
        });
        VegetableRepository vegRepo = proxy(VegetableRepository.class, (p, m, a) -> List.of());
        StockMovementRepository movRepo = proxy(StockMovementRepository.class, (p, m, a) -> List.of());
        PurchaseItemRepository purItemRepo = proxy(PurchaseItemRepository.class, (p, m, a) -> List.of());

        BusinessOverviewService service = new BusinessOverviewService(
                new InventoryInsightsService(vegRepo, movRepo, orderRepo, saleItemRepo, purItemRepo, FIXED_CLOCK),
                orderRepo, saleRepo, saleItemRepo, paymentRepo, purchaseRepo, movRepo, supplierPayRepo, FIXED_CLOCK);

        BusinessOverviewService.BusinessOverviewResponse res = service.overview();
        assertNull(res.kpis().salesChangePercent());
        assertTrue(res.topSellingToday().isEmpty());
    }

    @Test
    void overviewLoadsRecentPurchasesViaLightweightSupplierGraphWithoutPaginatedCollectionFetch() throws Exception {
        Method top3Method = PurchaseRepository.class.getMethod("findTop3ByOrderByPurchaseDateDescIdDesc");
        org.springframework.data.jpa.repository.EntityGraph top3Graph =
                top3Method.getAnnotation(org.springframework.data.jpa.repository.EntityGraph.class);
        assertNotNull(top3Graph);
        assertEquals(List.of("supplier"), List.of(top3Graph.attributePaths()));

        Method pagedMethod = PurchaseRepository.class.getMethod(
                "findAllByOrderByPurchaseDateDescIdDesc", org.springframework.data.domain.Pageable.class);
        assertNotNull(pagedMethod);

        Supplier supplier = new Supplier();
        supplier.setId(7L);
        supplier.setName("Sahyadri Farms");

        Purchase p1 = new Purchase();
        p1.setId(42L);
        p1.setSupplier(supplier);
        p1.setPurchaseDate(LocalDate.of(2026, 11, 21));
        p1.setStatus(PurchaseStatus.COMPLETED);
        p1.setTotalCost(new BigDecimal("1250.5"));
        p1.setCreatedAt(LocalDateTime.of(2026, 11, 21, 9, 30));

        SaleRepository saleRepo = proxy(SaleRepository.class, (p, m, a) -> switch (m.getName()) {
            case "summarizeByPayment", "summarizeDailySalesBetween" -> List.of();
            case "totalItemsSoldBetween" -> BigDecimal.ZERO;
            default -> throw new UnsupportedOperationException(m.getName());
        });
        SaleItemRepository saleItemRepo = proxy(SaleItemRepository.class, (p, m, a) -> List.of());
        CustomerOrderRepository orderRepo = proxy(CustomerOrderRepository.class, (p, m, a) -> List.of());
        PaymentRepository paymentRepo = proxy(PaymentRepository.class, (p, m, a) -> switch (m.getName()) {
            case "sumCashSettledBetween", "sumPendingCashTotal", "sumSuccessfulRefundsBetween" -> BigDecimal.ZERO;
            default -> List.of();
        });
        PurchaseRepository purchaseRepo = proxy(PurchaseRepository.class, (p, m, a) -> switch (m.getName()) {
            case "totalSpendBetween", "sumAllCompletedPurchases" -> BigDecimal.ZERO;
            case "findTop3ByOrderByPurchaseDateDescIdDesc" -> List.of(p1);
            case "findAllByOrderByPurchaseDateDescIdDesc" ->
                    throw new AssertionError("Dashboard overview must not call paginated collection fetch");
            default -> List.of();
        });
        SupplierPaymentRepository supplierPayRepo = proxy(SupplierPaymentRepository.class, (p, m, a) -> switch (m.getName()) {
            case "sumAllPayments" -> BigDecimal.ZERO;
            default -> List.of();
        });
        VegetableRepository vegRepo = proxy(VegetableRepository.class, (p, m, a) -> List.of());
        StockMovementRepository movRepo = proxy(StockMovementRepository.class, (p, m, a) -> List.of());
        PurchaseItemRepository purItemRepo = proxy(PurchaseItemRepository.class, (p, m, a) -> List.of());

        BusinessOverviewService service = new BusinessOverviewService(
                new InventoryInsightsService(vegRepo, movRepo, orderRepo, saleItemRepo, purItemRepo, FIXED_CLOCK),
                orderRepo, saleRepo, saleItemRepo, paymentRepo, purchaseRepo, movRepo, supplierPayRepo, FIXED_CLOCK);

        BusinessOverviewService.BusinessOverviewResponse res = service.overview();
        assertEquals(1, res.recentActivity().size());
        BusinessOverviewService.RecentActivityItem item = res.recentActivity().get(0);
        assertEquals("PURCHASE", item.type());
        assertEquals("Purchase #42 (Sahyadri Farms)", item.title());
        assertEquals("COMPLETED", item.subtitle());
        assertEquals(new BigDecimal("1250.50"), item.amount());
        assertEquals("/staff/purchases/42", item.link());
    }

    @Test
    void overviewUsesFocusedQueriesWithoutDuplicatesPaginatedCountsOrFullSupplierDashboard() throws Exception {
        Method recentOrdersMethod = CustomerOrderRepository.class.getMethod(
                "findRecentValidOrders", LocalDateTime.class, LocalDateTime.class, Pageable.class);
        assertNull(recentOrdersMethod.getAnnotation(org.springframework.data.jpa.repository.EntityGraph.class));

        Method top3Movements = StockMovementRepository.class.getMethod("findTop3ByOrderByIdDesc");
        org.springframework.data.jpa.repository.EntityGraph movGraph =
                top3Movements.getAnnotation(org.springframework.data.jpa.repository.EntityGraph.class);
        assertNotNull(movGraph);
        assertEquals(List.of("vegetable"), List.of(movGraph.attributePaths()));

        Method top3Payments = SupplierPaymentRepository.class.getMethod("findTop3ByOrderByIdDesc");
        org.springframework.data.jpa.repository.EntityGraph payGraph =
                top3Payments.getAnnotation(org.springframework.data.jpa.repository.EntityGraph.class);
        assertNotNull(payGraph);
        assertEquals(List.of("supplier"), List.of(payGraph.attributePaths()));

        Vegetable tomato = new Vegetable();
        tomato.setId(1L);
        tomato.setNameEn("Tomato");
        tomato.setBaseUnit(UnitType.KG);
        tomato.setActive(true);

        AtomicInteger totalQueries = new AtomicInteger();
        AtomicInteger vegQueries = new AtomicInteger();
        AtomicInteger recentOrderLimit = new AtomicInteger(-1);

        SaleRepository saleRepo = proxy(SaleRepository.class, (p, m, a) -> {
            totalQueries.incrementAndGet();
            return switch (m.getName()) {
                case "summarizeByPayment" -> List.of();
                default -> throw new UnsupportedOperationException("SaleRepository." + m.getName());
            };
        });
        SaleItemRepository saleItemRepo = proxy(SaleItemRepository.class, (p, m, a) -> {
            totalQueries.incrementAndGet();
            return List.of();
        });
        CustomerOrderRepository orderRepo = proxy(CustomerOrderRepository.class, (p, m, a) -> {
            totalQueries.incrementAndGet();
            return switch (m.getName()) {
                case "findValidOrdersBetween" ->
                        throw new AssertionError("Overview must use findRecentValidOrders with LIMIT 3");
                case "findRecentValidOrders" -> {
                    recentOrderLimit.set(((Pageable) a[2]).getPageSize());
                    yield List.of();
                }
                default -> List.of();
            };
        });
        PaymentRepository paymentRepo = proxy(PaymentRepository.class, (p, m, a) -> {
            totalQueries.incrementAndGet();
            return switch (m.getName()) {
                case "sumCashSettledBetween", "sumPendingCashTotal", "sumSuccessfulRefundsBetween" -> BigDecimal.ZERO;
                case "sumSuccessfulCollectionsByMethodBetween" -> List.of();
                default -> throw new UnsupportedOperationException("PaymentRepository." + m.getName());
            };
        });
        PurchaseRepository purchaseRepo = proxy(PurchaseRepository.class, (p, m, a) -> {
            totalQueries.incrementAndGet();
            return switch (m.getName()) {
                case "sumAllCompletedPurchases" -> BigDecimal.ZERO;
                case "findTop3ByOrderByPurchaseDateDescIdDesc" -> List.of();
                case "summarizeAllSupplierPurchases" ->
                        throw new AssertionError("Overview must not load full supplier purchase breakdown");
                default -> throw new UnsupportedOperationException("PurchaseRepository." + m.getName());
            };
        });
        SupplierPaymentRepository supplierPayRepo = proxy(SupplierPaymentRepository.class, (p, m, a) -> {
            totalQueries.incrementAndGet();
            return switch (m.getName()) {
                case "sumAllPayments" -> BigDecimal.ZERO;
                case "findTop3ByOrderByIdDesc" -> List.of();
                case "findAll", "summarizeAllSupplierPayments" ->
                        throw new AssertionError("Overview must not call paginated findAll or full supplier payments");
                default -> throw new UnsupportedOperationException("SupplierPaymentRepository." + m.getName());
            };
        });
        VegetableRepository vegRepo = proxy(VegetableRepository.class, (p, m, a) -> {
            totalQueries.incrementAndGet();
            vegQueries.incrementAndGet();
            return List.of(tomato);
        });
        StockMovementRepository movRepo = proxy(StockMovementRepository.class, (p, m, a) -> {
            totalQueries.incrementAndGet();
            return switch (m.getName()) {
                case "findAll" -> throw new AssertionError("Overview must not call paginated StockMovement.findAll");
                case "stockOfActiveVegetables", "findTop3ByOrderByIdDesc" -> List.of();
                default -> throw new UnsupportedOperationException("StockMovementRepository." + m.getName());
            };
        });
        PurchaseItemRepository purItemRepo = proxy(PurchaseItemRepository.class, (p, m, a) -> {
            totalQueries.incrementAndGet();
            return List.of();
        });

        BusinessOverviewService service = new BusinessOverviewService(
                new InventoryInsightsService(vegRepo, movRepo, orderRepo, saleItemRepo, purItemRepo, FIXED_CLOCK),
                orderRepo, saleRepo, saleItemRepo, paymentRepo, purchaseRepo, movRepo, supplierPayRepo, FIXED_CLOCK);

        service.overview();

        assertEquals(23, totalQueries.get());
        assertEquals(1, vegQueries.get());
        assertEquals(3, recentOrderLimit.get());
    }

    @Test
    void overviewPreservesRecentActivityOrderingLimitAndFinancialCalculations() {
        Vegetable tomato = new Vegetable();
        tomato.setId(1L);
        tomato.setNameEn("Tomato");
        tomato.setBaseUnit(UnitType.KG);
        tomato.setActive(true);

        Supplier supplier = new Supplier();
        supplier.setId(7L);
        supplier.setName("Sahyadri Farms");

        CustomerOrder o1 = new CustomerOrder();
        o1.setId(101L);
        o1.setStatus(OrderStatus.DELIVERED);
        o1.setFinalTotal(new BigDecimal("300.00"));
        o1.setCreatedAt(LocalDateTime.of(2026, 11, 21, 15, 0));

        CustomerOrder o2 = new CustomerOrder();
        o2.setId(102L);
        o2.setStatus(OrderStatus.PLACED);
        o2.setEstimatedTotal(new BigDecimal("180.00"));
        o2.setCreatedAt(LocalDateTime.of(2026, 11, 21, 11, 0));

        CustomerOrder o3 = new CustomerOrder();
        o3.setId(103L);
        o3.setStatus(OrderStatus.CONFIRMED);
        o3.setEstimatedTotal(new BigDecimal("220.00"));
        o3.setCreatedAt(LocalDateTime.of(2026, 11, 21, 8, 0));

        Purchase p1 = new Purchase();
        p1.setId(42L);
        p1.setSupplier(supplier);
        p1.setStatus(PurchaseStatus.COMPLETED);
        p1.setTotalCost(new BigDecimal("1250.5"));
        p1.setCreatedAt(LocalDateTime.of(2026, 11, 21, 14, 0));

        Purchase p2 = new Purchase();
        p2.setId(41L);
        p2.setSupplier(supplier);
        p2.setStatus(PurchaseStatus.COMPLETED);
        p2.setTotalCost(new BigDecimal("400.00"));
        p2.setCreatedAt(LocalDateTime.of(2026, 11, 21, 9, 0));

        StockMovement m1 = new StockMovement(tomato, MovementType.PURCHASE, new BigDecimal("25"), "PURCHASE", 42L, null, 1L);
        ReflectionTestUtils.setField(m1, "id", 201L);
        ReflectionTestUtils.setField(m1, "createdAt", LocalDateTime.of(2026, 11, 21, 13, 0));

        StockMovement m2 = new StockMovement(tomato, MovementType.WASTAGE, new BigDecimal("-2"), null, null, "spoiled", 1L);
        ReflectionTestUtils.setField(m2, "id", 202L);
        ReflectionTestUtils.setField(m2, "createdAt", LocalDateTime.of(2026, 11, 21, 7, 0));

        SupplierPayment sp1 = new SupplierPayment();
        sp1.setId(301L);
        sp1.setSupplier(supplier);
        sp1.setPaymentMethod(SupplierPaymentMethod.UPI);
        sp1.setAmount(new BigDecimal("500.00"));
        sp1.setCreatedAt(LocalDateTime.of(2026, 11, 21, 12, 0));

        SupplierPayment sp2 = new SupplierPayment();
        sp2.setId(302L);
        sp2.setSupplier(supplier);
        sp2.setPaymentMethod(SupplierPaymentMethod.CASH);
        sp2.setAmount(new BigDecimal("200.00"));
        sp2.setCreatedAt(LocalDateTime.of(2026, 11, 21, 6, 0));

        SaleRepository saleRepo = proxy(SaleRepository.class, (p, m, a) -> List.of());
        SaleItemRepository saleItemRepo = proxy(SaleItemRepository.class, (p, m, a) -> List.of());
        CustomerOrderRepository orderRepo = proxy(CustomerOrderRepository.class, (p, m, a) -> switch (m.getName()) {
            case "findRecentValidOrders" -> List.of(o1, o2, o3);
            default -> List.of();
        });
        PaymentRepository paymentRepo = proxy(PaymentRepository.class, (p, m, a) -> switch (m.getName()) {
            case "sumCashSettledBetween", "sumPendingCashTotal", "sumSuccessfulRefundsBetween" -> BigDecimal.ZERO;
            default -> List.of();
        });
        PurchaseRepository purchaseRepo = proxy(PurchaseRepository.class, (p, m, a) -> switch (m.getName()) {
            case "sumAllCompletedPurchases" -> new BigDecimal("1650.50");
            case "findTop3ByOrderByPurchaseDateDescIdDesc" -> List.of(p1, p2);
            default -> List.of();
        });
        SupplierPaymentRepository supplierPayRepo = proxy(SupplierPaymentRepository.class, (p, m, a) -> switch (m.getName()) {
            case "sumAllPayments" -> new BigDecimal("700.00");
            case "findTop3ByOrderByIdDesc" -> List.of(sp1, sp2);
            default -> List.of();
        });
        VegetableRepository vegRepo = proxy(VegetableRepository.class, (p, m, a) -> List.of(tomato));
        StockMovementRepository movRepo = proxy(StockMovementRepository.class, (p, m, a) -> switch (m.getName()) {
            case "findTop3ByOrderByIdDesc" -> List.of(m1, m2);
            default -> List.of();
        });
        PurchaseItemRepository purItemRepo = proxy(PurchaseItemRepository.class, (p, m, a) -> List.of());

        BusinessOverviewService service = new BusinessOverviewService(
                new InventoryInsightsService(vegRepo, movRepo, orderRepo, saleItemRepo, purItemRepo, FIXED_CLOCK),
                orderRepo, saleRepo, saleItemRepo, paymentRepo, purchaseRepo, movRepo, supplierPayRepo, FIXED_CLOCK);

        BusinessOverviewService.BusinessOverviewResponse res = service.overview();
        assertEquals(new BigDecimal("950.50"), res.financials().supplierOutstandingPayable());
        assertEquals(8, res.recentActivity().size());
        assertEquals("Order #101", res.recentActivity().get(0).title());
        assertEquals("Purchase #42 (Sahyadri Farms)", res.recentActivity().get(1).title());
        assertEquals("Tomato (PURCHASE)", res.recentActivity().get(2).title());
        assertEquals("Paid Sahyadri Farms", res.recentActivity().get(3).title());
        assertEquals("Order #102", res.recentActivity().get(4).title());
        assertEquals("Purchase #41 (Sahyadri Farms)", res.recentActivity().get(5).title());
        assertEquals("Order #103", res.recentActivity().get(6).title());
        assertEquals("Tomato (WASTAGE)", res.recentActivity().get(7).title());
    }

    private static CustomerOrderRepository.StatusSummary statusRow(OrderStatus status, long cnt, String total) {
        return new CustomerOrderRepository.StatusSummary() {
            @Override public OrderStatus getStatus() { return status; }
            @Override public Long getCnt() { return cnt; }
            @Override public BigDecimal getTotal() { return new BigDecimal(total); }
        };
    }
}
