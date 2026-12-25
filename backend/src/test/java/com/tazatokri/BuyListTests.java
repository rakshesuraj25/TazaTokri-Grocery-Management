package com.tazatokri;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.springframework.security.access.prepost.PreAuthorize;

import com.tazatokri.catalog.Vegetable;
import com.tazatokri.inventory.BuyListController;
import com.tazatokri.inventory.BuyListService;
import com.tazatokri.inventory.BuyListService.BuyList;
import com.tazatokri.inventory.BuyListService.SupplierGroup;
import com.tazatokri.inventory.InventoryInsightsService.DemandCategory;
import com.tazatokri.inventory.InventoryInsightsService.ProductDemandInsight;
import com.tazatokri.inventory.InventoryInsightsService.PurchaseAction;
import com.tazatokri.inventory.SalesTrend;
import com.tazatokri.inventory.StockoutRisk;
import com.tazatokri.purchase.SupplierRateComparisonService.SupplierRate;
import com.tazatokri.purchase.SupplierRateComparisonService.VegetableRates;

class BuyListTests {

	private static final LocalDate TOMORROW = LocalDate.of(2026, 12, 23);

	private static ProductDemandInsight product(long id, String name, String unit, String stock, String avgDaily,
			PurchaseAction action) {
		BigDecimal zero = BigDecimal.ZERO;
		return new ProductDemandInsight(id, name, unit, new BigDecimal(stock), zero, zero, 5,
				new BigDecimal(avgDaily), zero, zero, SalesTrend.STABLE, null, StockoutRisk.LOW,
				DemandCategory.SELLING_WELL, action, false, false, zero, zero, "", null, null);
	}

	private static SupplierRate rate(long supplierId, String supplier, String last) {
		BigDecimal r = new BigDecimal(last);
		return new SupplierRate(supplierId, supplier, r, LocalDate.of(2026, 12, 20), r, r, 1, false);
	}

	private static Vegetable names(long id, String mr, String hi) {
		Vegetable v = new Vegetable();
		v.setId(id);
		v.setNameMr(mr);
		v.setNameHi(hi);
		return v;
	}

	@Test
	void groupsTomorrowsNeedsByCheapestSupplierAndRoundsToShopUnits() {
		List<ProductDemandInsight> products = List.of(
				// needs 8 kg/day, has 2.2 -> 5.8 -> 6.0 kg; cheapest is Ramesh at 20
				product(1, "Tomato", "KG", "2.2", "8", PurchaseAction.BUY_TODAY),
				// needs 3 kg/day, has 1 -> 2.0 kg; cheapest is Ramesh at 30
				product(2, "Onion", "KG", "1", "3", PurchaseAction.PURCHASE_SOON),
				// needs 4.2 bunches/day, has 1 -> 3.2 -> 4 bunches; only Sunil sells it
				product(3, "Coriander", "BUNCH", "1", "4.2", PurchaseAction.PURCHASE_SOON),
				// enough stock -> left out
				product(4, "Potato", "KG", "50", "2", PurchaseAction.STOCK_SUFFICIENT),
				// too little history -> only counted
				product(5, "Yam", "KG", "0", "0", PurchaseAction.NO_DATA),
				// needs 1 piece, no supplier bought it recently -> "no supplier" group, no cost
				product(6, "Pumpkin", "PIECE", "0", "0.4", PurchaseAction.BUY_TODAY));
		List<VegetableRates> rates = List.of(
				new VegetableRates(1L, "Tomato", "KG", List.of(rate(10, "Ramesh", "20"), rate(11, "Sunil", "24"))),
				new VegetableRates(2L, "Onion", "KG", List.of(rate(11, "Sunil", "32"), rate(10, "Ramesh", "30"))),
				new VegetableRates(3L, "Coriander", "BUNCH", List.of(rate(11, "Sunil", "8"))));

		BuyList list = BuyListService.build(products, rates, Map.of(1L, names(1, "टोमॅटो", "टमाटर")), 1, TOMORROW);

		assertEquals(TOMORROW, list.forDate());
		assertEquals(4, list.itemCount());
		assertEquals(1, list.noHistoryCount());
		assertEquals(3, list.groups().size());

		SupplierGroup ramesh = list.groups().get(0);
		assertEquals("Ramesh", ramesh.supplierName());
		assertEquals(0, new BigDecimal("180.00").compareTo(ramesh.estimatedTotal())); // 6*20 + 2*30
		assertEquals("Tomato", ramesh.lines().get(0).nameEn()); // urgent first
		assertTrue(ramesh.lines().get(0).urgent());
		assertEquals(0, new BigDecimal("6.0").compareTo(ramesh.lines().get(0).suggestedQty()));
		assertEquals("टोमॅटो", ramesh.lines().get(0).nameMr());
		assertEquals(0, new BigDecimal("2.0").compareTo(ramesh.lines().get(1).suggestedQty()));
		assertFalse(ramesh.lines().get(1).urgent());

		SupplierGroup sunil = list.groups().get(1);
		assertEquals("Sunil", sunil.supplierName());
		assertEquals(0, new BigDecimal("4").compareTo(sunil.lines().get(0).suggestedQty()));
		assertEquals(0, new BigDecimal("32.00").compareTo(sunil.estimatedTotal()));

		SupplierGroup none = list.groups().get(2);
		assertNull(none.supplierId());
		assertEquals("Pumpkin", none.lines().get(0).nameEn());
		assertEquals(0, BigDecimal.ONE.compareTo(none.lines().get(0).suggestedQty()));
		assertNull(none.lines().get(0).estimatedCost());

		assertEquals(0, new BigDecimal("212.00").compareTo(list.estimatedTotal()));
	}

	@Test
	void coveringMoreDaysBuysMore() {
		List<ProductDemandInsight> products = List.of(product(1, "Tomato", "KG", "2", "8", PurchaseAction.BUY_TODAY));
		BuyList two = BuyListService.build(products, List.of(), Map.of(), 2, TOMORROW);
		assertEquals(0, new BigDecimal("14.0").compareTo(two.groups().get(0).lines().get(0).suggestedQty()));
	}

	@Test
	void onlyTheOwnerCanSeeTheBuyList() throws NoSuchMethodException {
		PreAuthorize rule = BuyListController.class.getMethod("buyList", int.class, int.class).getAnnotation(PreAuthorize.class);
		assertEquals("hasRole('OWNER')", rule.value());
	}
}
