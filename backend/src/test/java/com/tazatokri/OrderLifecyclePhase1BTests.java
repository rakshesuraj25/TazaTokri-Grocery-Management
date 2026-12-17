package com.tazatokri;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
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
import java.util.concurrent.locks.ReentrantLock;

import org.junit.jupiter.api.Test;
import org.springframework.security.access.prepost.PreAuthorize;

import com.tazatokri.catalog.UnitType;
import com.tazatokri.catalog.Vegetable;
import com.tazatokri.catalog.VegetableRepository;
import com.tazatokri.catalog.VegetableUnit;
import com.tazatokri.common.InvalidOrderStateException;
import com.tazatokri.common.ResourceNotFoundException;
import com.tazatokri.delivery.DeliveryAttempt;
import com.tazatokri.delivery.DeliveryAttemptRepository;
import com.tazatokri.delivery.DeliveryAuditLogRepository;
import com.tazatokri.delivery.DeliveryController;
import com.tazatokri.delivery.DeliveryRules;
import com.tazatokri.delivery.DeliveryService;
import com.tazatokri.delivery.DeliveryStatus;
import com.tazatokri.inventory.InventoryService;
import com.tazatokri.inventory.MovementType;
import com.tazatokri.inventory.StockMovement;
import com.tazatokri.inventory.StockMovementRepository;
import com.tazatokri.order.CustomerOrder;
import com.tazatokri.order.CustomerOrderController;
import com.tazatokri.order.CustomerOrderRepository;
import com.tazatokri.order.DailyOrderCounter;
import com.tazatokri.order.DailyOrderCounterRepository;
import com.tazatokri.order.DailyOrderTokenService;
import com.tazatokri.order.OrderDeliveryStatus;
import com.tazatokri.order.OrderFlowService;
import com.tazatokri.order.OrderItemRequest;
import com.tazatokri.order.OrderLifecycleAuditService;
import com.tazatokri.order.OrderPaymentMethod;
import com.tazatokri.order.OrderPaymentStatus;
import com.tazatokri.order.OrderResponse;
import com.tazatokri.order.OrderService;
import com.tazatokri.order.OrderStatus;
import com.tazatokri.order.OrderStatusHistory;
import com.tazatokri.order.OrderStatusHistoryRepository;
import com.tazatokri.order.PackRequest;
import com.tazatokri.order.PlaceOrderRequest;
import com.tazatokri.order.StaffOrderController;
import com.tazatokri.payment.CollectionRequest;
import com.tazatokri.payment.OnlinePaymentService;
import com.tazatokri.payment.Payment;
import com.tazatokri.payment.PaymentKind;
import com.tazatokri.payment.PaymentMethod;
import com.tazatokri.payment.PaymentRepository;
import com.tazatokri.payment.PaymentService;
import com.tazatokri.payment.PaymentStatus;
import com.tazatokri.payment.RazorpayGateway;
import com.tazatokri.payment.VerifyRequest;
import com.tazatokri.pricing.VegetablePrice;
import com.tazatokri.pricing.VegetablePriceRepository;
import com.tazatokri.user.Address;
import com.tazatokri.user.AddressRepository;
import com.tazatokri.user.Role;
import com.tazatokri.user.User;
import com.tazatokri.user.UserRepository;

class OrderLifecyclePhase1BTests {

    private static final ZoneId IST = ZoneId.of("Asia/Kolkata");
    private static final Clock FIXED_CLOCK = Clock.fixed(Instant.parse("2026-11-28T04:30:00Z"), IST);

    @SuppressWarnings("unchecked")
    private static <T> T proxy(Class<T> iface, InvocationHandler handler) {
        return (T) Proxy.newProxyInstance(iface.getClassLoader(), new Class<?>[] { iface }, handler);
    }

    private static void setField(Object target, String name, Object val) throws Exception {
        Field f = target.getClass().getDeclaredField(name);
        f.setAccessible(true);
        f.set(target, val);
    }

    private static final class LifecycleHarness {
        final Map<Long, CustomerOrder> orderStore = new ConcurrentHashMap<>();
        final Map<Long, DeliveryAttempt> attemptStore = new ConcurrentHashMap<>();
        final Map<Long, Payment> paymentStore = new ConcurrentHashMap<>();
        final List<OrderStatusHistory> historyStore = java.util.Collections.synchronizedList(new ArrayList<>());
        final List<StockMovement> movements = java.util.Collections.synchronizedList(new ArrayList<>());
        final Map<DailyOrderCounter.CounterId, DailyOrderCounter> counterStore = new ConcurrentHashMap<>();
        final ReentrantLock orderRowLock = new ReentrantLock();
        final AtomicLong orderSeq = new AtomicLong(1000);
        final AtomicLong attemptSeq = new AtomicLong(1);
        final AtomicLong paymentSeq = new AtomicLong(1);
        final AtomicLong historySeq = new AtomicLong(1);

        final User customer1;
        final User customer2;
        final User staff;
        final User owner;
        final User rider;

        final OrderService orderService;
        final OrderFlowService flowService;
        final DeliveryService deliveryService;
        final OnlinePaymentService onlinePaymentService;
        final OrderLifecycleAuditService auditService;

        LifecycleHarness() throws Exception {
            customer1 = makeUser(1L, "9876543210", "Asha Patil", Set.of(Role.CUSTOMER));
            customer2 = makeUser(2L, "9876543211", "Other Customer", Set.of(Role.CUSTOMER));
            staff = makeUser(3L, "9876543212", "Staff User", Set.of(Role.STAFF));
            owner = makeUser(4L, "9876543213", "Owner User", Set.of(Role.OWNER));
            rider = makeUser(5L, "9876543214", "Rider User", Set.of(Role.DELIVERY));

            Map<String, User> usersByPhone = Map.of(
                    customer1.getPhone(), customer1,
                    customer2.getPhone(), customer2,
                    staff.getPhone(), staff,
                    owner.getPhone(), owner,
                    rider.getPhone(), rider);
            Map<Long, User> usersById = Map.of(
                    1L, customer1, 2L, customer2, 3L, staff, 4L, owner, 5L, rider);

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

            movements.add(new StockMovement(veg, MovementType.PURCHASE, new BigDecimal("100.000"),
                    "PURCHASE", 1L, "Initial stock", 4L));

            OrderStatusHistoryRepository historyRepo = proxy(OrderStatusHistoryRepository.class, (p, m, a) -> switch (m.getName()) {
                case "save" -> {
                    OrderStatusHistory h = (OrderStatusHistory) a[0];
                    setField(h, "id", historySeq.getAndIncrement());
                    historyStore.add(h);
                    yield h;
                }
                case "findByOrderIdOrderByCreatedAtAscIdAsc" -> {
                    Long oid = (Long) a[0];
                    yield historyStore.stream()
                            .filter(h -> oid.equals(h.getOrderId()))
                            .sorted(Comparator.comparing(OrderStatusHistory::getCreatedAt)
                                    .thenComparing(OrderStatusHistory::getId))
                            .toList();
                }
                default -> throw new UnsupportedOperationException("OrderStatusHistoryRepository." + m.getName());
            });
            auditService = new OrderLifecycleAuditService(historyRepo, FIXED_CLOCK);

            DailyOrderCounterRepository counterRepo = proxy(DailyOrderCounterRepository.class, (p, m, a) -> switch (m.getName()) {
                case "ensureCounterRow" -> {
                    LocalDate d = LocalDate.parse(a[0].toString());
                    String branch = (String) a[1];
                    LocalDateTime updatedAt = (LocalDateTime) a[2];
                    counterStore.putIfAbsent(new DailyOrderCounter.CounterId(d, branch),
                            new DailyOrderCounter(d, branch, 0, updatedAt));
                    yield null;
                }
                case "lockCounter" -> Optional.ofNullable(counterStore.get(
                        new DailyOrderCounter.CounterId(LocalDate.parse(a[0].toString()), (String) a[1])));
                case "updateTokenNumber" -> {
                    DailyOrderCounter existing = counterStore.get(
                            new DailyOrderCounter.CounterId(LocalDate.parse(a[0].toString()), (String) a[1]));
                    if (existing == null) {
                        yield 0;
                    }
                    existing.setLastTokenNumber((int) a[2]);
                    existing.setUpdatedAt((LocalDateTime) a[3]);
                    yield 1;
                }
                case "save" -> {
                    DailyOrderCounter c = (DailyOrderCounter) a[0];
                    counterStore.put(new DailyOrderCounter.CounterId(c.getBusinessDate(), c.getBranchCode()), c);
                    yield c;
                }
                default -> throw new UnsupportedOperationException(m.getName());
            });
            DailyOrderTokenService tokenService = new DailyOrderTokenService(counterRepo, FIXED_CLOCK);

            CustomerOrderRepository orderRepo = proxy(CustomerOrderRepository.class, (p, m, a) -> switch (m.getName()) {
                case "findWithDetailsByClientRef" -> {
                    String ref = (String) a[0];
                    yield orderStore.values().stream().filter(o -> ref.equals(o.getClientRef())).findFirst();
                }
                case "save" -> {
                    CustomerOrder o = (CustomerOrder) a[0];
                    if (o.getId() == null) o.setId(orderSeq.getAndIncrement());
                    orderStore.put(o.getId(), o);
                    yield o;
                }
                case "findById", "findByIdForUpdate", "findWithDetailsById" ->
                        Optional.ofNullable(orderStore.get((Long) a[0]));
                case "findWithDetailsByIdAndCustomerId" -> {
                    Long oid = (Long) a[0];
                    Long cid = (Long) a[1];
                    yield Optional.ofNullable(orderStore.get(oid)).filter(o -> cid.equals(o.getCustomerId()));
                }
                default -> throw new UnsupportedOperationException("CustomerOrderRepository." + m.getName());
            });

            UserRepository userRepo = proxy(UserRepository.class, (p, m, a) -> switch (m.getName()) {
                case "findByPhone" -> Optional.ofNullable(usersByPhone.get(a[0]));
                case "findById" -> Optional.ofNullable(usersById.get(a[0]));
                default -> throw new UnsupportedOperationException("UserRepository." + m.getName());
            });
            AddressRepository addrRepo = proxy(AddressRepository.class, (p, m, a) -> switch (m.getName()) {
                case "findByIdAndUserId", "findByIdAndUserIdAndActiveTrue" -> Optional.of(addr);
                default -> throw new UnsupportedOperationException(m.getName());
            });
            VegetableRepository vegRepo = proxy(VegetableRepository.class, (p, m, a) -> switch (m.getName()) {
                case "findWithDetailsById", "findByIdForUpdate" -> Optional.of(veg);
                default -> throw new UnsupportedOperationException(m.getName());
            });
            VegetablePriceRepository priceRepo = proxy(VegetablePriceRepository.class, (p, m, a) -> switch (m.getName()) {
                case "findFirstByVegetableIdOrderByIdDesc" -> Optional.of(price);
                default -> throw new UnsupportedOperationException(m.getName());
            });
            StockMovementRepository movRepo = proxy(StockMovementRepository.class, (p, m, a) -> switch (m.getName()) {
                case "currentStock" -> movements.stream().map(StockMovement::getQuantity)
                        .reduce(BigDecimal.ZERO, BigDecimal::add);
                case "save" -> {
                    StockMovement sm = (StockMovement) a[0];
                    movements.add(sm);
                    yield sm;
                }
                default -> throw new UnsupportedOperationException(m.getName());
            });
            PaymentRepository payRepo = proxy(PaymentRepository.class, (p, m, a) -> switch (m.getName()) {
                case "save" -> {
                    Payment pay = (Payment) a[0];
                    if (pay.getId() == null) pay.setId(paymentSeq.getAndIncrement());
                    paymentStore.put(pay.getId(), pay);
                    yield pay;
                }
                case "findByOrderIdOrderByIdAsc" -> paymentStore.values().stream()
                        .filter(pay -> a[0].equals(pay.getOrderId()))
                        .sorted(Comparator.comparing(Payment::getId))
                        .toList();
                case "findFirstByOrderIdAndMethodAndKindAndStatus" -> paymentStore.values().stream()
                        .filter(pay -> a[0].equals(pay.getOrderId())
                                && a[1] == pay.getMethod() && a[2] == pay.getKind() && a[3] == pay.getStatus())
                        .findFirst();
                case "findFirstByMethodAndKindAndReference" -> paymentStore.values().stream()
                        .filter(pay -> a[0] == pay.getMethod() && a[1] == pay.getKind() && a[2].equals(pay.getReference()))
                        .findFirst();
                case "netPaid" -> {
                    Long oid = (Long) a[0];
                    BigDecimal total = BigDecimal.ZERO;
                    for (Payment pay : paymentStore.values()) {
                        if (oid.equals(pay.getOrderId()) && pay.getStatus() == PaymentStatus.SUCCESS) {
                            total = pay.getKind() == PaymentKind.COLLECTION
                                    ? total.add(pay.getAmount()) : total.subtract(pay.getAmount());
                        }
                    }
                    yield total;
                }
                default -> throw new UnsupportedOperationException("PaymentRepository." + m.getName());
            });
            DeliveryAttemptRepository attemptRepo = proxy(DeliveryAttemptRepository.class, (p, m, a) -> switch (m.getName()) {
                case "save" -> {
                    DeliveryAttempt da = (DeliveryAttempt) a[0];
                    if (da.getId() == null) setField(da, "id", attemptSeq.getAndIncrement());
                    attemptStore.put(da.getId(), da);
                    yield da;
                }
                case "findFirstByOrderIdAndStatusIn" -> {
                    Long oid = (Long) a[0];
                    @SuppressWarnings("unchecked")
                    java.util.Collection<DeliveryStatus> statuses = (java.util.Collection<DeliveryStatus>) a[1];
                    yield attemptStore.values().stream()
                            .filter(da -> oid.equals(da.getOrderId()) && statuses.contains(da.getStatus()))
                            .findFirst();
                }
                case "findFirstByOrderIdOrderByIdDesc" -> attemptStore.values().stream()
                        .filter(da -> a[0].equals(da.getOrderId()))
                        .max(Comparator.comparing(DeliveryAttempt::getId));
                default -> throw new UnsupportedOperationException("DeliveryAttemptRepository." + m.getName());
            });
            DeliveryAuditLogRepository deliveryAuditRepo = proxy(DeliveryAuditLogRepository.class, (p, m, a) -> a[0]);

            InventoryService invService = new InventoryService(movRepo, vegRepo, userRepo);
            DeliveryRules rules = new DeliveryRules(
                    List.of("411026"), new BigDecimal("150.00"), new BigDecimal("30.00"),
                    new BigDecimal("300.00"), "18:00", null, FIXED_CLOCK);

            orderService = new OrderService(
                    orderRepo, userRepo, addrRepo, vegRepo, priceRepo, invService, rules, null, FIXED_CLOCK);
            orderService.setTokenService(tokenService);
            orderService.setAuditService(auditService);

            PaymentService paymentService = new PaymentService(payRepo, userRepo);
            paymentService.setAuditService(auditService);

            flowService = new OrderFlowService(orderRepo, userRepo, invService, paymentService, new BigDecimal("20.00"));
            flowService.setAuditService(auditService);

            deliveryService = new DeliveryService(
                    attemptRepo, orderRepo, userRepo, paymentService, payRepo,
                    null, null, deliveryAuditRepo, null, null, null, 30, 5, false);
            deliveryService.setOrderAuditService(auditService);

            RazorpayGateway testGateway = new RazorpayGateway("rzp_test_key", "rzp_test_secret", "wh_secret") {
                @Override public boolean isConfigured() { return true; }
                @Override public String createOrder(long amountPaise, String receipt) { return "order_rzp_" + receipt; }
                @Override public boolean verifyPaymentSignature(String o, String p, String s) { return "valid_sig".equals(s); }
            };
            onlinePaymentService = new OnlinePaymentService(payRepo, orderRepo, userRepo, testGateway, paymentService);
            onlinePaymentService.setAuditService(auditService);
        }

        private static User makeUser(Long id, String phone, String name, Set<Role> roles) throws Exception {
            User u = new User();
            setField(u, "id", id);
            u.setPhone(phone);
            u.setFullName(name);
            u.setRoles(roles);
            return u;
        }

        OrderResponse placeCod(String ref) {
            return orderService.place(new PlaceOrderRequest(ref, 501L, OrderPaymentMethod.COD,
                    List.of(new OrderItemRequest(20L, 201L, 1))), customer1.getPhone());
        }
    }

    @Test
    void enforcesRoleBasedAuthorizationAndCustomerOwnership() throws Exception {
        assertEquals("hasAnyRole('OWNER','STAFF')",
                StaffOrderController.class.getAnnotation(PreAuthorize.class).value());
        assertEquals("hasRole('CUSTOMER')",
                CustomerOrderController.class.getAnnotation(PreAuthorize.class).value());
        assertEquals("hasAnyRole('DELIVERY','OWNER','STAFF')",
                DeliveryController.class.getAnnotation(PreAuthorize.class).value());
        assertEquals("hasRole('DELIVERY')",
                DeliveryController.class.getMethod("deliver", Long.class, CollectionRequest.class,
                        org.springframework.security.core.Authentication.class)
                        .getAnnotation(PreAuthorize.class).value());

        LifecycleHarness h = new LifecycleHarness();
        OrderResponse order = h.placeCod("auth-1");

        // Customer 2 cannot view history or cancel Customer 1's order
        assertThrows(ResourceNotFoundException.class,
                () -> h.flowService.historyForCustomer(order.id(), h.customer2.getPhone()));
        assertThrows(ResourceNotFoundException.class,
                () -> h.flowService.cancelByCustomer(order.id(), "Not mine", h.customer2.getPhone()));
    }

    @Test
    void validatesOrderTransitionsSeparatesDimensionsAndRecordsAuditTrail() throws Exception {
        LifecycleHarness h = new LifecycleHarness();

        // Transition validator rejects invalid skips & terminal transitions
        assertThrows(InvalidOrderStateException.class,
                () -> OrderLifecycleAuditService.validateOrderTransition(OrderStatus.PLACED, OrderStatus.PACKED));
        assertThrows(InvalidOrderStateException.class,
                () -> OrderLifecycleAuditService.validateOrderTransition(OrderStatus.DELIVERED, OrderStatus.CONFIRMED));
        assertThrows(InvalidOrderStateException.class,
                () -> OrderLifecycleAuditService.validateOrderTransition(OrderStatus.CANCELLED, OrderStatus.PLACED));

        // 1. Place COD order -> PLACED, payment PENDING, delivery PENDING, dailyToken 001
        OrderResponse placed = h.placeCod("flow-1");
        assertEquals(OrderStatus.PLACED, placed.status());
        assertEquals(OrderPaymentStatus.PENDING, placed.paymentStatus());
        assertEquals(OrderDeliveryStatus.PENDING, placed.deliveryStatus());
        assertEquals("001", placed.dailyToken());

        // Cannot pack before confirm
        assertThrows(InvalidOrderStateException.class, () -> h.flowService.pack(
                placed.id(), new PackRequest(List.of(new PackRequest.Line(20L, BigDecimal.ONE))), h.staff.getPhone()));

        // 2. Confirm -> CONFIRMED (payment & delivery stay PENDING); duplicate confirm rejected
        OrderResponse confirmed = h.flowService.confirm(placed.id(), h.staff.getPhone());
        assertEquals(OrderStatus.CONFIRMED, confirmed.status());
        assertEquals(OrderPaymentStatus.PENDING, confirmed.paymentStatus());
        assertEquals(OrderDeliveryStatus.PENDING, confirmed.deliveryStatus());
        assertThrows(InvalidOrderStateException.class, () -> h.flowService.confirm(placed.id(), h.staff.getPhone()));

        // 3. Pack -> PACKED; staff cannot cancel PACKED (only owner), customer cannot cancel PACKED
        OrderResponse packed = h.flowService.pack(
                placed.id(), new PackRequest(List.of(new PackRequest.Line(20L, BigDecimal.ONE))), h.staff.getPhone());
        assertEquals(OrderStatus.PACKED, packed.status());
        assertThrows(InvalidOrderStateException.class,
                () -> h.flowService.cancelByCustomer(placed.id(), "Too late", h.customer1.getPhone()));
        assertThrows(InvalidOrderStateException.class,
                () -> h.flowService.cancelByStaff(placed.id(), "Staff cannot cancel packed", h.staff.getPhone(), false));

        // 4. Delivery assign -> ASSIGNED; start -> OUT_FOR_DELIVERY; fail -> FAILED (order back to PACKED);
        // returnToStore -> RETURNED_TO_SHOP; re-assign -> start -> deliver -> DELIVERED + COD SUCCESS
        h.deliveryService.assign(placed.id(), h.rider.getId(), h.staff.getPhone());
        assertEquals(OrderDeliveryStatus.ASSIGNED, h.orderStore.get(placed.id()).getDeliveryStatus());

        h.deliveryService.start(placed.id(), h.rider.getPhone());
        assertEquals(OrderStatus.OUT_FOR_DELIVERY, h.orderStore.get(placed.id()).getStatus());
        assertEquals(OrderDeliveryStatus.OUT_FOR_DELIVERY, h.orderStore.get(placed.id()).getDeliveryStatus());

        h.deliveryService.fail(placed.id(), "Gate locked", h.rider.getPhone());
        assertEquals(OrderStatus.PACKED, h.orderStore.get(placed.id()).getStatus());
        assertEquals(OrderDeliveryStatus.FAILED, h.orderStore.get(placed.id()).getDeliveryStatus());
        assertEquals(OrderPaymentStatus.PENDING, h.orderStore.get(placed.id()).getPaymentStatus());

        h.deliveryService.returnToStore(placed.id(), "Returned to counter", h.staff.getPhone());
        assertEquals(OrderDeliveryStatus.RETURNED_TO_SHOP, h.orderStore.get(placed.id()).getDeliveryStatus());

        h.deliveryService.assign(placed.id(), h.rider.getId(), h.staff.getPhone());
        h.deliveryService.start(placed.id(), h.rider.getPhone());
        h.deliveryService.manualOtpOverride(placed.id(), "Customer phone is switched off", h.staff.getPhone());
        h.deliveryService.deliver(
                placed.id(),
                new CollectionRequest(PaymentMethod.CASH, new BigDecimal("190.00"), null, "Asha", null),
                h.rider.getPhone());

        CustomerOrder done = h.orderStore.get(placed.id());
        assertEquals(OrderStatus.DELIVERED, done.getStatus());
        assertEquals(OrderDeliveryStatus.DELIVERED, done.getDeliveryStatus());
        assertEquals(OrderPaymentStatus.SUCCESS, done.getPaymentStatus());

        // Duplicate delivery completion rejected (no active attempt remains after DELIVERED)
        assertThrows(ResourceNotFoundException.class, () -> h.deliveryService.deliver(
                placed.id(),
                new CollectionRequest(PaymentMethod.CASH, new BigDecimal("190.00"), null, "Asha", null),
                h.rider.getPhone()));

        // Audit history recorded across ORDER, DELIVERY, and PAYMENT dimensions with dailyToken
        var history = h.flowService.historyForCustomer(placed.id(), h.customer1.getPhone());
        assertTrue(history.size() >= 8);
        assertTrue(history.stream().allMatch(e -> "001".equals(e.dailyToken())));
        assertTrue(history.stream().anyMatch(e -> "ORDER".equals(e.dimension()) && "CONFIRMED".equals(e.newStatus())));
        assertTrue(history.stream().anyMatch(e -> "DELIVERY".equals(e.dimension()) && "RETURNED_TO_SHOP".equals(e.newStatus())));
        assertTrue(history.stream().anyMatch(e -> "PAYMENT".equals(e.dimension()) && "SUCCESS".equals(e.newStatus())));
    }

    @Test
    void keepsOnlinePaymentAndDeliveryIndependentAndPreventsDuplicateCancellationAndStockRelease() throws Exception {
        LifecycleHarness h = new LifecycleHarness();
        BigDecimal initialStock = h.movements.stream().map(StockMovement::getQuantity)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        // Place ONLINE order -> PENDING_PAYMENT, payment PENDING, delivery PENDING
        OrderResponse online = h.orderService.place(
                new PlaceOrderRequest("online-1", 501L, OrderPaymentMethod.ONLINE,
                        List.of(new OrderItemRequest(20L, 201L, 2))),
                h.customer1.getPhone());
        assertEquals(OrderStatus.PENDING_PAYMENT, online.status());
        assertEquals(OrderPaymentStatus.PENDING, online.paymentStatus());
        assertEquals(OrderDeliveryStatus.PENDING, online.deliveryStatus());
        assertEquals("001", online.dailyToken());

        // Payment failure keeps order PENDING_PAYMENT for retry, paymentStatus FAILED
        var init = h.onlinePaymentService.start(online.id(), h.customer1.getPhone());
        h.onlinePaymentService.markFailed(online.id(), init.razorpayOrderId(), "pay_fail_1", "Bank declined",
                h.customer1.getPhone());
        assertEquals(OrderStatus.PENDING_PAYMENT, h.orderStore.get(online.id()).getStatus());
        assertEquals(OrderPaymentStatus.FAILED, h.orderStore.get(online.id()).getPaymentStatus());

        // Retry & verify -> order PLACED, payment SUCCESS, delivery STILL PENDING (payment != delivery!)
        var retryInit = h.onlinePaymentService.start(online.id(), h.customer1.getPhone());
        h.onlinePaymentService.verify(online.id(),
                new VerifyRequest(retryInit.razorpayOrderId(), "pay_ok_1", "valid_sig"),
                h.customer1.getPhone());
        CustomerOrder paidOrder = h.orderStore.get(online.id());
        assertEquals(OrderStatus.PLACED, paidOrder.getStatus());
        assertEquals(OrderPaymentStatus.SUCCESS, paidOrder.getPaymentStatus());
        assertEquals(OrderDeliveryStatus.PENDING, paidOrder.getDeliveryStatus());

        // Cancel once -> releases stock once, preserves token 001, queues 1 refund; duplicate cancel rejected
        OrderResponse cancelled = h.flowService.cancelByCustomer(online.id(), "No longer needed", h.customer1.getPhone());
        assertEquals(OrderStatus.CANCELLED, cancelled.status());
        assertEquals("001", cancelled.dailyToken());
        assertThrows(InvalidOrderStateException.class,
                () -> h.flowService.cancelByCustomer(online.id(), "Duplicate cancel", h.customer1.getPhone()));

        BigDecimal afterCancelStock = h.movements.stream().map(StockMovement::getQuantity)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        assertEquals(0, initialStock.compareTo(afterCancelStock), "Stock must be released exactly once");

        long refundCount = h.paymentStore.values().stream()
                .filter(p -> p.getKind() == PaymentKind.REFUND).count();
        assertEquals(1L, refundCount, "Duplicate cancellation must not create duplicate refunds");
    }

    @Test
    void preventsConcurrentConflictingTransitionsOnSameOrder() throws Exception {
        LifecycleHarness h = new LifecycleHarness();
        OrderResponse placed = h.placeCod("conc-1");

        ExecutorService pool = Executors.newFixedThreadPool(2);
        CountDownLatch start = new CountDownLatch(1);
        Future<Boolean> f1 = pool.submit(() -> {
            start.await();
            h.orderRowLock.lock();
            try {
                h.flowService.confirm(placed.id(), h.staff.getPhone());
                return true;
            } catch (InvalidOrderStateException ex) {
                return false;
            } finally {
                h.orderRowLock.unlock();
            }
        });
        Future<Boolean> f2 = pool.submit(() -> {
            start.await();
            h.orderRowLock.lock();
            try {
                h.flowService.confirm(placed.id(), h.staff.getPhone());
                return true;
            } catch (InvalidOrderStateException ex) {
                return false;
            } finally {
                h.orderRowLock.unlock();
            }
        });
        start.countDown();
        int successes = (f1.get() ? 1 : 0) + (f2.get() ? 1 : 0);
        pool.shutdown();

        assertEquals(1, successes, "Only one concurrent staff confirm transition may succeed");
    }
}
