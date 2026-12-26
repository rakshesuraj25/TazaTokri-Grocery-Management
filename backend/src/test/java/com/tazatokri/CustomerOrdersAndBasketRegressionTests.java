package com.tazatokri;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.lang.reflect.Field;
import java.lang.reflect.InvocationHandler;
import java.lang.reflect.Method;
import java.lang.reflect.Proxy;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;

import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;

import com.tazatokri.basket.BasketService;
import com.tazatokri.basket.RecurringBasketScheduleRepository;
import com.tazatokri.basket.SavedBasket;
import com.tazatokri.basket.SavedBasketItem;
import com.tazatokri.basket.SavedBasketRepository;
import com.tazatokri.catalog.UnitType;
import com.tazatokri.catalog.Vegetable;
import com.tazatokri.catalog.VegetableRepository;
import com.tazatokri.catalog.VegetableUnit;
import com.tazatokri.delivery.DeliveryRules;
import com.tazatokri.delivery.StoreSettingsController;
import com.tazatokri.inventory.InventoryService;
import com.tazatokri.inventory.StockMovementRepository;
import com.tazatokri.order.CustomerOrder;
import com.tazatokri.order.CustomerOrderRepository;
import com.tazatokri.order.OrderItem;
import com.tazatokri.order.OrderPaymentMethod;
import com.tazatokri.order.OrderResponse;
import com.tazatokri.order.OrderService;
import com.tazatokri.order.OrderStatus;
import com.tazatokri.payment.RazorpayGateway;
import com.tazatokri.pricing.VegetablePrice;
import com.tazatokri.pricing.VegetablePriceRepository;
import com.tazatokri.user.AddressRepository;
import com.tazatokri.user.User;
import com.tazatokri.user.UserRepository;

class CustomerOrdersAndBasketRegressionTests {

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

    @Test
    void customerOrderRepositoryUsesTwoPhasePaginationWithoutEntityGraphOnPageable() throws Exception {
        for (Method findIds : List.of(
                CustomerOrderRepository.class.getMethod("findIdsByCustomerId", Long.class, Pageable.class),
                CustomerOrderRepository.class.getMethod("findIdsWithVegetables", Long.class, Collection.class, Pageable.class),
                CustomerOrderRepository.class.getMethod("findIdsByNumberLike", Long.class, String.class, Pageable.class))) {
            assertNull(findIds.getAnnotation(EntityGraph.class),
                    "Paginated ID query must not attach @EntityGraph to avoid Hibernate 7 TiDB derived-table alias SQL");
        }

        Method findDetails = CustomerOrderRepository.class.getMethod("findWithDetailsByIdIn", Collection.class);
        EntityGraph eg = findDetails.getAnnotation(EntityGraph.class);
        assertNotNull(eg);
        assertEquals(List.of("items", "items.vegetable"), List.of(eg.attributePaths()));
    }

    @Test
    void customerOrderListPreservesOrderingPaginationEmptyPagesAndCustomerIsolation() throws Exception {
        User cust1 = new User();
        setField(cust1, "id", 10L);
        cust1.setPhone("9111111111");

        User cust2 = new User();
        setField(cust2, "id", 20L);
        cust2.setPhone("9222222222");

        Vegetable tomato = new Vegetable();
        setField(tomato, "id", 1L);
        tomato.setNameEn("Tomato");
        tomato.setBaseUnit(UnitType.KG);

        Vegetable onion = new Vegetable();
        setField(onion, "id", 2L);
        onion.setNameEn("Onion");
        onion.setBaseUnit(UnitType.KG);

        List<CustomerOrder> allOrders = new ArrayList<>();
        for (long id = 1; id <= 25; id++) {
            CustomerOrder o = new CustomerOrder();
            o.setId(id);
            o.setCustomerId(id % 5 == 0 ? 20L : 10L); // 20 orders for cust1, 5 for cust2
            o.setClientRef("REF-" + id);
            o.setStatus(OrderStatus.PLACED);
            o.setPaymentMethod(OrderPaymentMethod.COD);
            o.setDeliveryDate(LocalDate.of(2026, 11, 29));
            o.setDeliveryAddress("Addr " + id);
            o.setDeliveryPincode("411026");
            o.setSubtotal(new BigDecimal("200.00"));
            o.setDeliveryFee(new BigDecimal("30.00"));
            o.setEstimatedTotal(new BigDecimal("230.00"));

            OrderItem i1 = new OrderItem();
            i1.setOrder(o);
            i1.setVegetable(tomato);
            i1.setQuantity(BigDecimal.ONE);
            i1.setUnitPrice(new BigDecimal("40.00"));
            i1.setEstimatedLineTotal(new BigDecimal("40.00"));

            OrderItem i2 = new OrderItem();
            i2.setOrder(o);
            i2.setVegetable(onion);
            i2.setQuantity(new BigDecimal("2.000"));
            i2.setUnitPrice(new BigDecimal("80.00"));
            i2.setEstimatedLineTotal(new BigDecimal("160.00"));

            o.getItems().add(i1);
            o.getItems().add(i2);
            allOrders.add(o);
        }

        CustomerOrderRepository orderRepo = proxy(CustomerOrderRepository.class, (p, m, a) -> switch (m.getName()) {
            case "findIdsByCustomerId" -> {
                Long cid = (Long) a[0];
                Pageable pageable = (Pageable) a[1];
                List<Long> matching = allOrders.stream()
                        .filter(o -> o.getCustomerId().equals(cid))
                        .map(CustomerOrder::getId)
                        .sorted(Comparator.reverseOrder())
                        .toList();
                int start = (int) pageable.getOffset();
                int end = Math.min(start + pageable.getPageSize(), matching.size());
                List<Long> slice = start >= matching.size() ? List.of() : matching.subList(start, end);
                yield new PageImpl<>(slice, pageable, matching.size());
            }
            case "findWithDetailsByIdIn" -> {
                @SuppressWarnings("unchecked")
                Collection<Long> ids = (Collection<Long>) a[0];
                // Intentionally return unsorted to verify OrderService restores Phase 1 ID order
                yield allOrders.stream()
                        .filter(o -> ids.contains(o.getId()))
                        .sorted(Comparator.comparing(CustomerOrder::getId))
                        .toList();
            }
            default -> throw new UnsupportedOperationException(m.getName());
        });

        UserRepository userRepo = proxy(UserRepository.class, (p, m, a) -> switch (m.getName()) {
            case "findByPhone" -> "9111111111".equals(a[0]) ? Optional.of(cust1) : Optional.of(cust2);
            default -> throw new UnsupportedOperationException(m.getName());
        });

        DeliveryRules rules = new DeliveryRules(
                List.of("411026"), new BigDecimal("150.00"), new BigDecimal("30.00"),
                new BigDecimal("300.00"), "18:00", null,
                Clock.fixed(Instant.parse("2026-11-29T06:00:00Z"), IST));

        OrderService service = new OrderService(
                orderRepo,
                userRepo,
                proxy(AddressRepository.class, (p, m, a) -> null),
                proxy(VegetableRepository.class, (p, m, a) -> null),
                proxy(VegetablePriceRepository.class, (p, m, a) -> null),
                new InventoryService(
                        proxy(StockMovementRepository.class, (p, m, a) -> null),
                        proxy(VegetableRepository.class, (p, m, a) -> null),
                        userRepo),
                rules);

        List<OrderResponse> page0 = service.list("9111111111", 0);
        assertEquals(20, page0.size());
        assertEquals(24L, page0.get(0).id());
        assertEquals(1L, page0.get(19).id());
        assertEquals(2, page0.get(0).items().size());
        assertEquals("Tomato", page0.get(0).items().get(0).vegetableName());
        assertTrue(page0.stream().noneMatch(o -> o.id() % 5 == 0), "Must isolate other customer's orders");

        List<OrderResponse> page1 = service.list("9111111111", 1);
        assertTrue(page1.isEmpty(), "Empty page must return empty list cleanly");

        List<OrderResponse> cust2Page0 = service.list("9222222222", 0);
        assertEquals(5, cust2Page0.size());
        assertEquals(25L, cust2Page0.get(0).id());
    }

    @Test
    void savedBasketRepositoryAvoidsMultipleBagFetchAndServiceEnrichesAndIsolates() throws Exception {
        Method listMethod = SavedBasketRepository.class.getMethod("findByCustomerIdOrderByUpdatedAtDescIdDesc", Long.class);
        EntityGraph eg = listMethod.getAnnotation(EntityGraph.class);
        assertNotNull(eg);
        assertFalse(List.of(eg.attributePaths()).contains("items.vegetable.units"),
                "SavedBasketRepository must not simultaneously fetch SavedBasket.items and Vegetable.units bags");

        User cust1 = new User();
        setField(cust1, "id", 10L);
        cust1.setPhone("9111111111");

        User custEmpty = new User();
        setField(custEmpty, "id", 30L);
        custEmpty.setPhone("9333333333");

        Vegetable tomato = new Vegetable();
        setField(tomato, "id", 1L);
        tomato.setNameEn("Tomato");
        tomato.setBaseUnit(UnitType.KG);
        tomato.setActive(true);
        tomato.setAvailable(true);
        VegetableUnit unit = new VegetableUnit();
        setField(unit, "id", 101L);
        unit.setLabel("1 KG");
        unit.setQuantityInBaseUnit(BigDecimal.ONE);
        unit.setActive(true);
        tomato.getUnits().add(unit);

        SavedBasket basket = new SavedBasket();
        setField(basket, "id", 501L);
        basket.setCustomerId(10L);
        basket.setName("Daily Essentials");
        SavedBasketItem bItem = new SavedBasketItem();
        bItem.setBasket(basket);
        bItem.setVegetable(tomato);
        bItem.setUnitId(101L);
        bItem.setCount(2);
        basket.getItems().add(bItem);

        var priceCtor = VegetablePrice.class.getDeclaredConstructor();
        priceCtor.setAccessible(true);
        VegetablePrice vp = priceCtor.newInstance();
        setField(vp, "vegetable", tomato);
        setField(vp, "pricePerUnit", new BigDecimal("40.00"));

        SavedBasketRepository basketRepo = proxy(SavedBasketRepository.class, (p, m, a) -> switch (m.getName()) {
            case "findByCustomerIdOrderByUpdatedAtDescIdDesc" ->
                    Long.valueOf(10L).equals(a[0]) ? List.of(basket) : List.of();
            default -> throw new UnsupportedOperationException(m.getName());
        });

        VegetableRepository vegRepo = proxy(VegetableRepository.class, (p, m, a) -> switch (m.getName()) {
            case "findWithDetailsByIdIn" -> List.of(tomato);
            default -> throw new UnsupportedOperationException(m.getName());
        });

        VegetablePriceRepository priceRepo = proxy(VegetablePriceRepository.class, (p, m, a) -> switch (m.getName()) {
            case "findAllCurrent" -> List.of(vp);
            default -> throw new UnsupportedOperationException(m.getName());
        });

        StockMovementRepository.VegetableQty stockRow = new StockMovementRepository.VegetableQty() {
            @Override public Long getVegetableId() { return 1L; }
            @Override public String getName() { return "Tomato"; }
            @Override public BigDecimal getQty() { return new BigDecimal("10.000"); }
        };

        StockMovementRepository movRepo = proxy(StockMovementRepository.class, (p, m, a) -> switch (m.getName()) {
            case "stockForVegetables" -> List.of(stockRow);
            default -> throw new UnsupportedOperationException(m.getName());
        });

        RecurringBasketScheduleRepository schedRepo = proxy(RecurringBasketScheduleRepository.class, (p, m, a) -> switch (m.getName()) {
            case "findByCustomerId" -> List.of();
            default -> throw new UnsupportedOperationException(m.getName());
        });

        UserRepository userRepo = proxy(UserRepository.class, (p, m, a) -> switch (m.getName()) {
            case "findByPhone" -> "9111111111".equals(a[0]) ? Optional.of(cust1) : Optional.of(custEmpty);
            default -> throw new UnsupportedOperationException(m.getName());
        });

        BasketService basketService = new BasketService(basketRepo, schedRepo, vegRepo, priceRepo, movRepo, userRepo);

        List<BasketService.SavedBasketDto> result = basketService.listForCustomer("9111111111");
        assertEquals(1, result.size());
        assertEquals("Daily Essentials", result.get(0).name());
        assertEquals(new BigDecimal("80.00"), result.get(0).estimatedTotal());
        assertEquals("1 KG", result.get(0).items().get(0).unitLabel());
        assertTrue(result.get(0).items().get(0).availableToday());

        List<BasketService.SavedBasketDto> emptyResult = basketService.listForCustomer("9333333333");
        assertTrue(emptyResult.isEmpty());
    }

    @Test
    void publicStoreSettingsReflectsRazorpayAvailabilityWithoutExposingSecrets() throws Exception {
        DeliveryRules rules = new DeliveryRules(
                List.of("411026"), new BigDecimal("150.00"), new BigDecimal("30.00"),
                new BigDecimal("300.00"), "18:00", null,
                Clock.fixed(Instant.parse("2026-11-29T06:00:00Z"), IST));

        RazorpayGateway unconfigured = new RazorpayGateway("", "", "");
        StoreSettingsController unavailableCtrl = new StoreSettingsController(rules, unconfigured);
        assertFalse(unavailableCtrl.getPublicSettings().onlinePaymentAvailable());

        RazorpayGateway configured = new RazorpayGateway("", "", "") {
            @Override public boolean isConfigured() { return true; }
        };
        StoreSettingsController availableCtrl = new StoreSettingsController(rules, configured);
        assertTrue(availableCtrl.getPublicSettings().onlinePaymentAvailable());
    }

    @Test
    void storeSettingsDefaultsOnlinePaymentUnavailableWhenGatewayAbsentOrUnknown() {
        DeliveryRules rules = new DeliveryRules(
                List.of("411026"), new BigDecimal("150.00"), new BigDecimal("30.00"),
                new BigDecimal("300.00"), "18:00", null,
                Clock.fixed(Instant.parse("2026-11-29T06:00:00Z"), IST));

        StoreSettingsController noGatewayCtrl = new StoreSettingsController(rules);
        assertFalse(noGatewayCtrl.getPublicSettings().onlinePaymentAvailable());
        assertFalse(noGatewayCtrl.getOwnerSettings().onlinePaymentAvailable());

        StoreSettingsController.StoreSettingsDto dto = new StoreSettingsController.StoreSettingsDto(
                List.of("411026"),
                new BigDecimal("150.00"),
                new BigDecimal("30.00"),
                new BigDecimal("300.00"),
                "18:00",
                true);
        assertFalse(dto.onlinePaymentAvailable());
    }
}
