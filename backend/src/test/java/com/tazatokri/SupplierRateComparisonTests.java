package com.tazatokri;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.lang.reflect.Proxy;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

import org.junit.jupiter.api.Test;

import com.tazatokri.catalog.UnitType;
import com.tazatokri.catalog.Vegetable;
import com.tazatokri.common.BadRequestException;
import com.tazatokri.purchase.Purchase;
import com.tazatokri.purchase.PurchaseItem;
import com.tazatokri.purchase.PurchaseItemRepository;
import com.tazatokri.purchase.Supplier;
import com.tazatokri.purchase.SupplierRateComparisonService;

class SupplierRateComparisonTests {

    private final List<PurchaseItem> lines = new ArrayList<>();
    private long nextId = 1;

    private Supplier supplier(long id, String name) {
        Supplier s = new Supplier();
        s.setId(id);
        s.setName(name);
        return s;
    }

    private Vegetable vegetable(long id, String name) {
        Vegetable v = new Vegetable();
        v.setId(id);
        v.setNameEn(name);
        v.setBaseUnit(UnitType.KG);
        return v;
    }

    private void bought(Supplier s, Vegetable v, String date, String qty, String rate) {
        Purchase p = new Purchase();
        p.setSupplier(s);
        p.setPurchaseDate(LocalDate.parse(date));
        PurchaseItem i = new PurchaseItem();
        i.setId(nextId++);
        i.setPurchase(p);
        i.setVegetable(v);
        i.setQuantity(new BigDecimal(qty));
        i.setRatePerUnit(new BigDecimal(rate));
        lines.add(i);
    }

    private SupplierRateComparisonService service() {
        PurchaseItemRepository repo = (PurchaseItemRepository) Proxy.newProxyInstance(
                PurchaseItemRepository.class.getClassLoader(), new Class<?>[] { PurchaseItemRepository.class },
                (proxy, m, a) -> {
                    if (!m.getName().equals("findCompletedSince")) throw new UnsupportedOperationException(m.getName());
                    LocalDate since = (LocalDate) a[0];
                    // same order as the real query: newest first
                    return lines.stream().filter(i -> !i.getPurchase().getPurchaseDate().isBefore(since))
                            .sorted(Comparator.comparing((PurchaseItem i) -> i.getPurchase().getPurchaseDate())
                                    .thenComparing(PurchaseItem::getId).reversed())
                            .toList();
                });
        return new SupplierRateComparisonService(repo,
                Clock.fixed(LocalDate.parse("2026-12-18").atStartOfDay(ZoneId.of("Asia/Kolkata")).toInstant(), ZoneId.of("Asia/Kolkata")));
    }

    @Test
    void comparesLatestRatesAndMarksTheCheapestSupplier() {
        Supplier mandi = supplier(1, "Mandi"), farm = supplier(2, "Farm");
        Vegetable tomato = vegetable(10, "Tomato"), onion = vegetable(11, "Onion");
        bought(mandi, tomato, "2026-12-01", "10", "30.00");
        bought(mandi, tomato, "2026-12-15", "30", "22.00"); // latest Mandi rate
        bought(farm, tomato, "2026-12-10", "20", "25.00");
        bought(farm, onion, "2026-12-12", "5", "40.00");
        bought(mandi, tomato, "2026-06-01", "100", "5.00"); // outside the 90-day window

        var result = service().compare(90);

        assertEquals(List.of("Onion", "Tomato"), result.stream().map(SupplierRateComparisonService.VegetableRates::vegetable).toList());
        var onionRates = result.get(0).suppliers();
        assertEquals(1, onionRates.size());
        assertFalse(onionRates.get(0).cheapestLastRate(), "nothing to compare with a single supplier");

        var tomatoRates = result.get(1).suppliers();
        assertEquals("Mandi", tomatoRates.get(0).supplierName());
        assertTrue(tomatoRates.get(0).cheapestLastRate());
        assertEquals(0, new BigDecimal("22.00").compareTo(tomatoRates.get(0).lastRate()));
        assertEquals(LocalDate.parse("2026-12-15"), tomatoRates.get(0).lastDate());
        assertEquals(0, new BigDecimal("24.00").compareTo(tomatoRates.get(0).averageRate()), "weighted by quantity");
        assertEquals(2, tomatoRates.get(0).purchases());
        assertFalse(tomatoRates.get(1).cheapestLastRate());
    }

    @Test
    void rejectsOddPeriods() {
        assertThrows(BadRequestException.class, () -> service().compare(3));
        assertThrows(BadRequestException.class, () -> service().compare(400));
    }
}
