package com.tazatokri;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.lang.reflect.InvocationHandler;
import java.lang.reflect.Proxy;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.atomic.AtomicLong;

import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import com.tazatokri.catalog.UnitType;
import com.tazatokri.catalog.Vegetable;
import com.tazatokri.catalog.VegetableRepository;
import com.tazatokri.common.BadRequestException;
import com.tazatokri.inventory.InventoryService;
import com.tazatokri.inventory.MovementType;
import com.tazatokri.inventory.StockMovement;
import com.tazatokri.inventory.StockMovementRepository;
import com.tazatokri.pricing.VegetablePriceRepository;
import com.tazatokri.sales.Sale;
import com.tazatokri.sales.SaleItem;
import com.tazatokri.sales.SalePaymentMethod;
import com.tazatokri.sales.SaleRepository;
import com.tazatokri.sales.SaleService;
import com.tazatokri.sales.SaleStatus;
import com.tazatokri.user.Role;
import com.tazatokri.user.User;
import com.tazatokri.user.UserRepository;

class SaleCancelTests {

    private static final ZoneId IST = ZoneId.of("Asia/Kolkata");
    private static final LocalDateTime NOON = LocalDateTime.of(2026, 12, 21, 12, 0);

    @SuppressWarnings("unchecked")
    private static <T> T proxy(Class<T> iface, InvocationHandler handler) {
        return (T) Proxy.newProxyInstance(iface.getClassLoader(), new Class<?>[] { iface }, handler);
    }

    /** A shop with one bill of 5 kg tomato, made at the given time. */
    private static final class Shop {
        final Vegetable tomato = new Vegetable();
        final Sale sale = new Sale();
        final List<StockMovement> movements = new ArrayList<>();
        long closingsToday;
        final SaleService service;

        Shop(LocalDateTime soldAt) {
            tomato.setId(1L);
            tomato.setNameEn("Tomato");
            tomato.setBaseUnit(UnitType.KG);
            tomato.setActive(true);
            tomato.setAvailable(true);
            ReflectionTestUtils.setField(sale, "id", 42L);
            sale.setClientRef("ref");
            sale.setPaymentMethod(SalePaymentMethod.CASH);
            sale.setTotalAmount(new BigDecimal("200.00"));
            sale.setCreatedBy(7L);
            sale.setCreatedAt(soldAt);
            SaleItem item = new SaleItem();
            item.setSale(sale);
            item.setVegetable(tomato);
            item.setQuantity(new BigDecimal("5.000"));
            item.setUnitPrice(new BigDecimal("40.00"));
            item.setLineTotal(new BigDecimal("200.00"));
            sale.getItems().add(item);

            User owner = new User();
            owner.setId(1L);
            owner.setPhone("9999999999");
            owner.setRoles(Set.of(Role.OWNER));
            owner.setActive(true);

            AtomicLong stock = new AtomicLong(15);
            VegetableRepository vegs = proxy(VegetableRepository.class, (p, m, a) -> switch (m.getName()) {
                case "findByIdForUpdate" -> Optional.of(tomato);
                default -> throw new UnsupportedOperationException(m.getName());
            });
            StockMovementRepository moves = proxy(StockMovementRepository.class, (p, m, a) -> switch (m.getName()) {
                case "currentStock" -> BigDecimal.valueOf(stock.get());
                case "save" -> {
                    movements.add((StockMovement) a[0]);
                    yield a[0];
                }
                default -> throw new UnsupportedOperationException(m.getName());
            });
            UserRepository users = proxy(UserRepository.class, (p, m, a) -> Optional.of(owner));
            SaleRepository sales = proxy(SaleRepository.class, (p, m, a) -> switch (m.getName()) {
                case "findByIdForUpdate" -> Optional.of(sale);
                case "countCashClosingsOn" -> closingsToday;
                case "save" -> a[0];
                default -> throw new UnsupportedOperationException(m.getName());
            });
            VegetablePriceRepository prices = proxy(VegetablePriceRepository.class, (p, m, a) -> {
                throw new UnsupportedOperationException(m.getName());
            });
            Clock clock = Clock.fixed(NOON.atZone(IST).toInstant(), IST);
            service = new SaleService(sales, vegs, prices, users,
                    new InventoryService(moves, vegs, users), clock);
        }
    }

    @Test
    void cancellingPutsTheStockBackAndRecordsWhoWhenAndWhy() {
        Shop shop = new Shop(NOON.minusHours(2));

        var res = shop.service.cancel(42L, "  typed 5 kg instead of 0.5 kg ", "9999999999");

        assertEquals(SaleStatus.CANCELLED, res.status());
        assertEquals("typed 5 kg instead of 0.5 kg", res.cancelReason());
        assertEquals(NOON, res.cancelledAt());
        assertEquals(1L, shop.sale.getCancelledBy());
        assertEquals(1, shop.movements.size());
        StockMovement back = shop.movements.get(0);
        assertEquals(MovementType.SHOP_SALE_CANCEL_RETURN, back.getType());
        assertEquals(0, new BigDecimal("5").compareTo(back.getQuantity()), "stock goes back up");
    }

    @Test
    void aBillIsCancelledOnlyOnce() {
        Shop shop = new Shop(NOON.minusHours(2));
        shop.service.cancel(42L, "wrong", "9999999999");

        var e = assertThrows(BadRequestException.class, () -> shop.service.cancel(42L, "again", "9999999999"));
        assertTrue(e.getMessage().contains("already cancelled"));
        assertEquals(1, shop.movements.size());
    }

    @Test
    void yesterdaysBillsAndClosedDaysCannotChange() {
        Shop yesterday = new Shop(NOON.minusDays(1));
        assertThrows(BadRequestException.class, () -> yesterday.service.cancel(42L, "late", "9999999999"));

        Shop closed = new Shop(NOON.minusHours(1));
        closed.closingsToday = 1;
        assertThrows(BadRequestException.class, () -> closed.service.cancel(42L, "late", "9999999999"));

        assertTrue(yesterday.movements.isEmpty() && closed.movements.isEmpty());
        assertEquals(SaleStatus.COMPLETED, closed.sale.getStatus());
    }

    @Test
    void aReasonIsRequiredAndAnInactiveVegetableCanStillGoBack() {
        Shop shop = new Shop(NOON.minusHours(1));
        assertThrows(BadRequestException.class, () -> shop.service.cancel(42L, "   ", "9999999999"));

        shop.tomato.setActive(false);
        shop.service.cancel(42L, "wrong", "9999999999");
        assertEquals(1, shop.movements.size());
    }
}
