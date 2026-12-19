package com.tazatokri;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.lang.reflect.InvocationHandler;
import java.lang.reflect.Proxy;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;

import org.junit.jupiter.api.Test;

import com.tazatokri.catalog.UnitType;
import com.tazatokri.catalog.Vegetable;
import com.tazatokri.catalog.VegetableRepository;
import com.tazatokri.common.BadRequestException;
import com.tazatokri.common.InsufficientStockException;
import com.tazatokri.inventory.InventoryService;
import com.tazatokri.inventory.MovementType;
import com.tazatokri.inventory.StockMovement;
import com.tazatokri.inventory.StockMovementRepository;
import com.tazatokri.pricing.PriceSource;
import com.tazatokri.pricing.VegetablePrice;
import com.tazatokri.pricing.VegetablePriceRepository;
import com.tazatokri.sales.Sale;
import com.tazatokri.sales.SaleItemRequest;
import com.tazatokri.sales.SalePaymentMethod;
import com.tazatokri.sales.SaleRepository;
import com.tazatokri.sales.SaleRequest;
import com.tazatokri.sales.SaleResponse;
import com.tazatokri.sales.SaleService;
import com.tazatokri.user.Role;
import com.tazatokri.user.User;
import com.tazatokri.user.UserRepository;

class SaleServiceTests {

    @SuppressWarnings("unchecked")
    private static <T> T proxy(Class<T> iface, InvocationHandler handler) {
        return (T) Proxy.newProxyInstance(iface.getClassLoader(), new Class<?>[] { iface }, handler);
    }

    private static Vegetable veg(Long id, String name, boolean active, boolean available) {
        Vegetable v = new Vegetable();
        v.setId(id);
        v.setNameEn(name);
        v.setBaseUnit(UnitType.KG);
        v.setActive(active);
        v.setAvailable(available);
        return v;
    }

    private static User staffUser() {
        User u = new User();
        u.setId(7L);
        u.setPhone("9876543210");
        u.setFullName("Staff");
        u.setRoles(Set.of(Role.STAFF));
        u.setActive(true);
        return u;
    }

    @Test
    void batchesMultipleAndDuplicateSaleLinesIntoSingleVegAndPriceQuery() {
        Vegetable tomato = veg(1L, "Tomato", true, true);
        Vegetable onion = veg(2L, "Onion", true, true);
        Vegetable potato = veg(3L, "Potato", true, true);

        Map<Long, Vegetable> vegMap = Map.of(1L, tomato, 2L, onion, 3L, potato);
        Map<Long, VegetablePrice> priceMap = Map.of(
                1L, new VegetablePrice(tomato, new BigDecimal("40.00"), PriceSource.MANUAL, "rate", 7L),
                2L, new VegetablePrice(onion, new BigDecimal("50.00"), PriceSource.MANUAL, "rate", 7L),
                3L, new VegetablePrice(potato, new BigDecimal("30.00"), PriceSource.MANUAL, "rate", 7L));
        Map<Long, BigDecimal> stockMap = new HashMap<>(Map.of(
                1L, new BigDecimal("10.000"),
                2L, new BigDecimal("10.000"),
                3L, new BigDecimal("10.000")));

        AtomicInteger vegBatchCalls = new AtomicInteger();
        AtomicInteger priceBatchCalls = new AtomicInteger();
        AtomicLong saleSeq = new AtomicLong(100);

        VegetableRepository vegRepo = proxy(VegetableRepository.class, (p, m, a) -> switch (m.getName()) {
            case "findAllById" -> {
                vegBatchCalls.incrementAndGet();
                List<Vegetable> out = new ArrayList<>();
                for (Object id : (Iterable<?>) a[0]) {
                    Vegetable v = vegMap.get((Long) id);
                    if (v != null) out.add(v);
                }
                yield out;
            }
            case "findByIdForUpdate" -> Optional.ofNullable(vegMap.get((Long) a[0]));
            default -> throw new UnsupportedOperationException("VegetableRepository." + m.getName());
        });

        VegetablePriceRepository priceRepo = proxy(VegetablePriceRepository.class, (p, m, a) -> switch (m.getName()) {
            case "findLatestForVegetables" -> {
                priceBatchCalls.incrementAndGet();
                List<VegetablePrice> out = new ArrayList<>();
                for (Object id : (Iterable<?>) a[0]) {
                    VegetablePrice vp = priceMap.get((Long) id);
                    if (vp != null) out.add(vp);
                }
                yield out;
            }
            default -> throw new UnsupportedOperationException("VegetablePriceRepository." + m.getName());
        });

        StockMovementRepository movRepo = proxy(StockMovementRepository.class, (p, m, a) -> switch (m.getName()) {
            case "currentStock" -> stockMap.getOrDefault((Long) a[0], BigDecimal.ZERO);
            case "save" -> {
                StockMovement sm = (StockMovement) a[0];
                stockMap.merge(sm.getVegetable().getId(), sm.getQuantity(), BigDecimal::add);
                yield sm;
            }
            default -> throw new UnsupportedOperationException("StockMovementRepository." + m.getName());
        });

        UserRepository userRepo = proxy(UserRepository.class, (p, m, a) -> Optional.of(staffUser()));
        SaleRepository saleRepo = proxy(SaleRepository.class, (p, m, a) -> switch (m.getName()) {
            case "findWithDetailsByClientRef" -> Optional.empty();
            case "save" -> {
                Sale s = (Sale) a[0];
                org.springframework.test.util.ReflectionTestUtils.setField(s, "id", saleSeq.getAndIncrement());
                yield s;
            }
            default -> throw new UnsupportedOperationException("SaleRepository." + m.getName());
        });

        InventoryService inventory = new InventoryService(movRepo, vegRepo, userRepo);
        SaleService service = new SaleService(saleRepo, vegRepo, priceRepo, userRepo, inventory);

        // 4 request lines across 3 distinct vegetables (Tomato appears twice and must merge to 1.500 kg)
        SaleResponse res = service.create(new SaleRequest("batch-pos-1", SalePaymentMethod.CASH, List.of(
                new SaleItemRequest(3L, new BigDecimal("2.000")),
                new SaleItemRequest(1L, new BigDecimal("0.500")),
                new SaleItemRequest(2L, new BigDecimal("0.500")),
                new SaleItemRequest(1L, new BigDecimal("1.000"))
        )), "9876543210");

        assertEquals(1, vegBatchCalls.get(), "Expected exactly 1 batch vegetable query");
        assertEquals(1, priceBatchCalls.get(), "Expected exactly 1 batch price query");
        assertEquals(3, res.items().size());
        // 1.5*40 (60.00) + 0.5*50 (25.00) + 2.0*30 (60.00) = 145.00
        assertEquals(new BigDecimal("145.00"), res.totalAmount());
        assertEquals(new BigDecimal("8.500"), stockMap.get(1L));
        assertEquals(new BigDecimal("9.500"), stockMap.get(2L));
        assertEquals(new BigDecimal("8.000"), stockMap.get(3L));
    }

    @Test
    void rejectsMissingProductMissingPriceUnavailableAndInsufficientStock() {
        Vegetable activeVeg = veg(1L, "Tomato", true, true);
        Vegetable noPriceVeg = veg(2L, "Spinach", true, true);
        Vegetable unavailableVeg = veg(3L, "Peas", true, false);
        Map<Long, Vegetable> vegMap = Map.of(1L, activeVeg, 2L, noPriceVeg, 3L, unavailableVeg);
        Map<Long, VegetablePrice> priceMap = Map.of(
                1L, new VegetablePrice(activeVeg, new BigDecimal("40.00"), PriceSource.MANUAL, "rate", 7L),
                3L, new VegetablePrice(unavailableVeg, new BigDecimal("60.00"), PriceSource.MANUAL, "rate", 7L));

        VegetableRepository vegRepo = proxy(VegetableRepository.class, (p, m, a) -> switch (m.getName()) {
            case "findAllById" -> {
                List<Vegetable> out = new ArrayList<>();
                for (Object id : (Iterable<?>) a[0]) {
                    Vegetable v = vegMap.get((Long) id);
                    if (v != null) out.add(v);
                }
                yield out;
            }
            case "findByIdForUpdate" -> Optional.ofNullable(vegMap.get((Long) a[0]));
            default -> throw new UnsupportedOperationException(m.getName());
        });

        VegetablePriceRepository priceRepo = proxy(VegetablePriceRepository.class, (p, m, a) -> switch (m.getName()) {
            case "findLatestForVegetables" -> {
                List<VegetablePrice> out = new ArrayList<>();
                for (Object id : (Iterable<?>) a[0]) {
                    VegetablePrice vp = priceMap.get((Long) id);
                    if (vp != null) out.add(vp);
                }
                yield out;
            }
            default -> throw new UnsupportedOperationException(m.getName());
        });

        StockMovementRepository movRepo = proxy(StockMovementRepository.class, (p, m, a) -> switch (m.getName()) {
            case "currentStock" -> new BigDecimal("1.000");
            case "save" -> a[0];
            default -> throw new UnsupportedOperationException(m.getName());
        });
        UserRepository userRepo = proxy(UserRepository.class, (p, m, a) -> Optional.of(staffUser()));
        SaleRepository saleRepo = proxy(SaleRepository.class, (p, m, a) -> switch (m.getName()) {
            case "findWithDetailsByClientRef" -> Optional.empty();
            case "save" -> {
                Sale s = (Sale) a[0];
                org.springframework.test.util.ReflectionTestUtils.setField(s, "id", 1L);
                yield s;
            }
            default -> throw new UnsupportedOperationException(m.getName());
        });

        InventoryService inventory = new InventoryService(movRepo, vegRepo, userRepo);
        SaleService service = new SaleService(saleRepo, vegRepo, priceRepo, userRepo, inventory);

        assertThrows(BadRequestException.class, () -> service.create(
                new SaleRequest("missing-veg", SalePaymentMethod.CASH,
                        List.of(new SaleItemRequest(999L, new BigDecimal("1.000")))),
                "9876543210"));

        assertThrows(BadRequestException.class, () -> service.create(
                new SaleRequest("missing-price", SalePaymentMethod.CASH,
                        List.of(new SaleItemRequest(2L, new BigDecimal("1.000")))),
                "9876543210"));

        assertThrows(BadRequestException.class, () -> service.create(
                new SaleRequest("unavail-veg", SalePaymentMethod.CASH,
                        List.of(new SaleItemRequest(3L, new BigDecimal("1.000")))),
                "9876543210"));

        assertThrows(InsufficientStockException.class, () -> service.create(
                new SaleRequest("oversell-veg", SalePaymentMethod.CASH,
                        List.of(new SaleItemRequest(1L, new BigDecimal("5.000")))),
                "9876543210"));
    }
}
