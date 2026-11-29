package com.tazatokri;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.lang.reflect.Field;
import java.lang.reflect.InvocationHandler;
import java.lang.reflect.Method;
import java.lang.reflect.Proxy;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.atomic.AtomicReference;
import java.util.concurrent.locks.ReentrantLock;

import org.junit.jupiter.api.Test;
import org.springframework.data.jpa.repository.Query;

import com.tazatokri.catalog.UnitType;
import com.tazatokri.catalog.Vegetable;
import com.tazatokri.catalog.VegetableRepository;
import com.tazatokri.catalog.VegetableUnit;
import com.tazatokri.delivery.DeliveryRules;
import com.tazatokri.inventory.InventoryService;
import com.tazatokri.inventory.MovementType;
import com.tazatokri.inventory.StockMovement;
import com.tazatokri.inventory.StockMovementRepository;
import com.tazatokri.order.CustomerOrder;
import com.tazatokri.order.CustomerOrderRepository;
import com.tazatokri.order.DailyOrderCounter;
import com.tazatokri.order.DailyOrderCounterRepository;
import com.tazatokri.order.DailyOrderTokenService;
import com.tazatokri.order.OrderFlowService;
import com.tazatokri.order.OrderItemRequest;
import com.tazatokri.order.OrderPaymentMethod;
import com.tazatokri.order.OrderResponse;
import com.tazatokri.order.OrderService;
import com.tazatokri.order.OrderStatus;
import com.tazatokri.order.PlaceOrderRequest;
import com.tazatokri.payment.PaymentRepository;
import com.tazatokri.payment.PaymentService;
import com.tazatokri.pricing.VegetablePrice;
import com.tazatokri.pricing.VegetablePriceRepository;
import com.tazatokri.user.Address;
import com.tazatokri.user.AddressRepository;
import com.tazatokri.user.User;
import com.tazatokri.user.UserRepository;

import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

class DailyOrderTokenTests {

    private static final ZoneId IST = ZoneId.of("Asia/Kolkata");

    @SuppressWarnings("unchecked")
    private static <T> T proxy(Class<T> iface, InvocationHandler handler) {
        return (T) Proxy.newProxyInstance(iface.getClassLoader(), new Class<?>[] { iface }, handler);
    }

    private static void setField(Object target, String name, Object val) throws Exception {
        Field f = target.getClass().getDeclaredField(name);
        f.setAccessible(true);
        f.set(target, val);
    }

    private static final class TokenHarness {
        final AtomicReference<Instant> nowRef = new AtomicReference<>(Instant.parse("2026-11-28T04:30:00Z")); // 10:00 IST
        final Clock mutableClock = new Clock() {
            @Override public ZoneId getZone() { return IST; }
            @Override public Clock withZone(ZoneId zone) { return this; }
            @Override public Instant instant() { return nowRef.get(); }
        };

        final Map<DailyOrderCounter.CounterId, DailyOrderCounter> counterStore = new ConcurrentHashMap<>();
        final ReentrantLock counterLock = new ReentrantLock();
        final Map<Long, CustomerOrder> orderStore = new ConcurrentHashMap<>();
        final AtomicLong orderSeq = new AtomicLong(100);
        final List<StockMovement> movements = java.util.Collections.synchronizedList(new ArrayList<>());

        final DailyOrderCounterRepository counterRepo;
        final DailyOrderTokenService tokenService;
        final CustomerOrderRepository orderRepo;
        final OrderService orderService;
        final OrderFlowService flowService;

        TokenHarness() throws Exception {
            User customer = new User();
            setField(customer, "id", 1L);
            customer.setPhone("9876543210");
            customer.setFullName("Test Customer");

            Address addr = new Address();
            setField(addr, "id", 501L);
            addr.setUserId(1L);
            addr.setActive(true);
            addr.setLine1("101 MG Road");
            addr.setPincode("411026");

            Vegetable veg = new Vegetable();
            setField(veg, "id", 20L);
            veg.setNameEn("Tomato");
            veg.setActive(true);
            veg.setAvailable(true);
            veg.setBaseUnit(UnitType.KG);

            VegetableUnit unit = new VegetableUnit();
            setField(unit, "id", 201L);
            unit.setLabel("1 kg");
            unit.setQuantityInBaseUnit(BigDecimal.ONE);
            unit.setActive(true);
            veg.getUnits().add(unit);

            var priceCtor = VegetablePrice.class.getDeclaredConstructor();
            priceCtor.setAccessible(true);
            VegetablePrice price = priceCtor.newInstance();
            setField(price, "pricePerUnit", new BigDecimal("160.00"));

            movements.add(new StockMovement(veg, MovementType.PURCHASE, new BigDecimal("500.000"),
                    "PURCHASE", 1L, "Initial stock", 1L));

            counterRepo = proxy(DailyOrderCounterRepository.class, (p, m, a) -> switch (m.getName()) {
                case "ensureCounterRow" -> {
                    LocalDate d = LocalDate.parse(a[0].toString());
                    String branch = (String) a[1];
                    LocalDateTime updatedAt = (LocalDateTime) a[2];
                    counterStore.putIfAbsent(new DailyOrderCounter.CounterId(d, branch),
                            new DailyOrderCounter(d, branch, 0, updatedAt));
                    yield null;
                }
                case "lockCounter" -> {
                    LocalDate d = LocalDate.parse(a[0].toString());
                    String branch = (String) a[1];
                    yield Optional.ofNullable(counterStore.get(new DailyOrderCounter.CounterId(d, branch)));
                }
                case "updateTokenNumber" -> {
                    LocalDate d = LocalDate.parse(a[0].toString());
                    String branch = (String) a[1];
                    int nextNum = (int) a[2];
                    LocalDateTime updatedAt = (LocalDateTime) a[3];
                    DailyOrderCounter existing = counterStore.get(new DailyOrderCounter.CounterId(d, branch));
                    if (existing == null) {
                        yield 0;
                    }
                    existing.setLastTokenNumber(nextNum);
                    existing.setUpdatedAt(updatedAt);
                    yield 1;
                }
                case "save" -> {
                    DailyOrderCounter c = (DailyOrderCounter) a[0];
                    counterStore.put(new DailyOrderCounter.CounterId(c.getBusinessDate(), c.getBranchCode()), c);
                    yield c;
                }
                default -> throw new UnsupportedOperationException("DailyOrderCounterRepository." + m.getName());
            });

            tokenService = new DailyOrderTokenService(counterRepo, mutableClock);

            orderRepo = proxy(CustomerOrderRepository.class, (p, m, a) -> switch (m.getName()) {
                case "findWithDetailsByClientRef" -> {
                    String ref = (String) a[0];
                    yield orderStore.values().stream().filter(o -> ref.equals(o.getClientRef())).findFirst();
                }
                case "save" -> {
                    CustomerOrder o = (CustomerOrder) a[0];
                    if (o.getId() == null) {
                        o.setId(orderSeq.getAndIncrement());
                    }
                    // Enforce unique (token_date, branch_code, token_number)
                    for (CustomerOrder existing : orderStore.values()) {
                        if (!existing.getId().equals(o.getId())
                                && o.getTokenDate() != null
                                && o.getTokenDate().equals(existing.getTokenDate())
                                && o.getBranchCode().equals(existing.getBranchCode())
                                && o.getTokenNumber() != null
                                && o.getTokenNumber().equals(existing.getTokenNumber())) {
                            throw new IllegalStateException("Duplicate daily token: " + o.getDailyToken());
                        }
                    }
                    orderStore.put(o.getId(), o);
                    yield o;
                }
                case "findById", "findByIdForUpdate", "findWithDetailsById" ->
                        Optional.ofNullable(orderStore.get((Long) a[0]));
                case "findByTokenDateAndDailyTokenOrderByIdDesc" -> {
                    LocalDate td = (LocalDate) a[0];
                    String tok = (String) a[1];
                    yield orderStore.values().stream()
                            .filter(o -> td.equals(o.getTokenDate()) && tok.equals(o.getDailyToken()))
                            .sorted(Comparator.comparing(CustomerOrder::getId).reversed())
                            .toList();
                }
                case "findByTokenDateBetweenAndTokenNumberIsNotNullOrderByTokenDateDescTokenNumberDesc" -> {
                    LocalDate from = (LocalDate) a[0];
                    LocalDate to = (LocalDate) a[1];
                    yield orderStore.values().stream()
                            .filter(o -> o.getTokenDate() != null && o.getTokenNumber() != null
                                    && !o.getTokenDate().isBefore(from) && !o.getTokenDate().isAfter(to))
                            .sorted(Comparator.comparing(CustomerOrder::getTokenDate, Comparator.reverseOrder())
                                    .thenComparing(CustomerOrder::getTokenNumber, Comparator.reverseOrder()))
                            .toList();
                }
                default -> throw new UnsupportedOperationException("CustomerOrderRepository." + m.getName());
            });

            UserRepository userRepo = proxy(UserRepository.class, (p, m, a) -> switch (m.getName()) {
                case "findByPhone" -> Optional.of(customer);
                default -> throw new UnsupportedOperationException("UserRepository." + m.getName());
            });
            AddressRepository addressRepo = proxy(AddressRepository.class, (p, m, a) -> switch (m.getName()) {
                case "findByIdAndUserId", "findByIdAndUserIdAndActiveTrue" -> Optional.of(addr);
                default -> throw new UnsupportedOperationException("AddressRepository." + m.getName());
            });
            VegetableRepository vegRepo = proxy(VegetableRepository.class, (p, m, a) -> switch (m.getName()) {
                case "findWithDetailsById", "findByIdForUpdate" -> Optional.of(veg);
                default -> throw new UnsupportedOperationException("VegetableRepository." + m.getName());
            });
            VegetablePriceRepository priceRepo = proxy(VegetablePriceRepository.class, (p, m, a) -> switch (m.getName()) {
                case "findFirstByVegetableIdOrderByIdDesc" -> Optional.of(price);
                default -> throw new UnsupportedOperationException("VegetablePriceRepository." + m.getName());
            });
            StockMovementRepository movRepo = proxy(StockMovementRepository.class, (p, m, a) -> switch (m.getName()) {
                case "currentStock" -> movements.stream().map(StockMovement::getQuantity)
                        .reduce(BigDecimal.ZERO, BigDecimal::add);
                case "save" -> {
                    StockMovement sm = (StockMovement) a[0];
                    movements.add(sm);
                    yield sm;
                }
                default -> throw new UnsupportedOperationException("StockMovementRepository." + m.getName());
            });
            PaymentRepository payRepo = proxy(PaymentRepository.class, (p, m, a) -> switch (m.getName()) {
                case "netPaid" -> BigDecimal.ZERO;
                default -> List.of();
            });

            InventoryService invService = new InventoryService(movRepo, vegRepo, userRepo);
            DeliveryRules rules = new DeliveryRules(
                    List.of("411026"), new BigDecimal("150.00"), new BigDecimal("30.00"),
                    new BigDecimal("300.00"), "18:00", null, mutableClock);

            orderService = new OrderService(
                    orderRepo, userRepo, addressRepo, vegRepo, priceRepo, invService, rules, null, mutableClock);
            orderService.setTokenService(tokenService);

            PaymentService paymentService = new PaymentService(payRepo, userRepo);
            flowService = new OrderFlowService(orderRepo, userRepo, invService, paymentService, new BigDecimal("20.00"));
        }

        OrderResponse placeOne(String clientRef) {
            counterLock.lock();
            try {
                return orderService.place(
                        new PlaceOrderRequest(clientRef, 501L, OrderPaymentMethod.COD,
                                List.of(new OrderItemRequest(20L, 201L, 1))),
                        "9876543210");
            } finally {
                counterLock.unlock();
            }
        }
    }

    @Test
    void verifiesSchemaUniqueConstraintAndNativeLockingQueries() throws Exception {
        Table table = CustomerOrder.class.getAnnotation(Table.class);
        assertNotNull(table);
        boolean hasTokenUnique = false;
        for (UniqueConstraint uc : table.uniqueConstraints()) {
            if ("uk_orders_daily_token".equals(uc.name())) {
                hasTokenUnique = List.of(uc.columnNames()).equals(List.of("token_date", "branch_code", "token_number"));
            }
        }
        assertTrue(hasTokenUnique, "CustomerOrder must declare uk_orders_daily_token(token_date, branch_code, token_number)");

        Method ensureMethod = DailyOrderCounterRepository.class.getMethod(
                "ensureCounterRow", String.class, String.class, LocalDateTime.class);
        Query ensureQuery = ensureMethod.getAnnotation(Query.class);
        assertNotNull(ensureQuery);
        assertTrue(ensureQuery.nativeQuery());
        assertTrue(ensureQuery.value().toUpperCase().contains("ON DUPLICATE KEY UPDATE"),
                "ensureCounterRow must use ON DUPLICATE KEY UPDATE to acquire an X-lock directly without S-to-X deadlock");

        Method lockMethod = DailyOrderCounterRepository.class.getMethod(
                "lockCounter", String.class, String.class);
        Query lockQuery = lockMethod.getAnnotation(Query.class);
        assertNotNull(lockQuery);
        assertTrue(lockQuery.nativeQuery());
        assertTrue(lockQuery.value().toUpperCase().contains("FOR UPDATE"));

        Method updateMethod = DailyOrderCounterRepository.class.getMethod(
                "updateTokenNumber", String.class, String.class, int.class, LocalDateTime.class);
        Query updateQuery = updateMethod.getAnnotation(Query.class);
        assertNotNull(updateQuery);
        assertTrue(updateQuery.nativeQuery());
        assertTrue(updateQuery.value().toUpperCase().contains("UPDATE DAILY_ORDER_COUNTERS"));
    }

    @Test
    void allocatesSequentialTokensResetsOnNewIstDayAndNeverReusesCancelledTokens() throws Exception {
        TokenHarness h = new TokenHarness();

        // Day 1: 2026-11-28 23:45 IST (18:15 UTC)
        h.nowRef.set(Instant.parse("2026-11-28T18:15:00Z"));
        OrderResponse o1 = h.placeOne("ref-d1-1");
        OrderResponse o2 = h.placeOne("ref-d1-2");
        assertEquals(LocalDate.of(2026, 11, 28), o1.tokenDate());
        assertEquals(1, o1.tokenNumber());
        assertEquals("001", o1.dailyToken());
        assertNotEquals(o1.id(), Long.valueOf(o1.tokenNumber()), "Internal order ID must remain separate from daily token");

        assertEquals(2, o2.tokenNumber());
        assertEquals("002", o2.dailyToken());

        // Cancel o1 -> o1 retains token 001, next order gets 003 (never reuses 001)
        OrderResponse cancelled = h.flowService.cancelByCustomer(o1.id(), "Changed mind", "9876543210");
        assertEquals(OrderStatus.CANCELLED, cancelled.status());
        assertEquals("001", cancelled.dailyToken());

        OrderResponse o3 = h.placeOne("ref-d1-3");
        assertEquals(3, o3.tokenNumber());
        assertEquals("003", o3.dailyToken());

        // Day 2 in Asia/Kolkata: 2026-11-28T18:45:00Z == 2026-11-29T00:15:00+05:30 -> resets to 001
        h.nowRef.set(Instant.parse("2026-11-28T18:45:00Z"));
        OrderResponse day2First = h.placeOne("ref-d2-1");
        assertEquals(LocalDate.of(2026, 11, 29), day2First.tokenDate());
        assertEquals(1, day2First.tokenNumber());
        assertEquals("001", day2First.dailyToken());

        // Search by token (accepts "1", "001", "#001") and token history
        assertEquals("001", DailyOrderTokenService.normalizeTokenSearch("1"));
        assertEquals("001", DailyOrderTokenService.normalizeTokenSearch("#001"));

        List<OrderResponse> foundDay1 = h.flowService.listForStaff(LocalDate.of(2026, 11, 28), null, "1");
        assertEquals(1, foundDay1.size());
        assertEquals(o1.id(), foundDay1.get(0).id());

        List<OrderResponse> history = h.flowService.tokenHistory(LocalDate.of(2026, 11, 28), LocalDate.of(2026, 11, 29));
        assertEquals(4, history.size());
        assertEquals(day2First.id(), history.get(0).id());
        assertEquals("003", history.get(1).dailyToken());
    }

    @Test
    void allocatesUniqueSequentialTokensUnderConcurrentOrderPlacement() throws Exception {
        TokenHarness h = new TokenHarness();
        int threads = 12;
        ExecutorService pool = Executors.newFixedThreadPool(threads);
        CountDownLatch ready = new CountDownLatch(1);
        List<Future<OrderResponse>> futures = new ArrayList<>();

        for (int i = 0; i < threads; i++) {
            final int idx = i;
            futures.add(pool.submit(() -> {
                ready.await();
                return h.placeOne("concurrent-ref-" + idx);
            }));
        }
        ready.countDown();

        Set<String> tokens = new HashSet<>();
        Set<Integer> numbers = new HashSet<>();
        for (Future<OrderResponse> f : futures) {
            OrderResponse res = f.get();
            tokens.add(res.dailyToken());
            numbers.add(res.tokenNumber());
        }
        pool.shutdown();

        assertEquals(threads, tokens.size(), "Every concurrent order must receive a unique daily token");
        assertEquals(threads, numbers.size());
        assertTrue(tokens.contains("001"));
        assertTrue(tokens.contains("012"));
    }
}
