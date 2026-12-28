package com.tazatokri;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.junit.jupiter.api.Test;
import org.springframework.security.access.prepost.PreAuthorize;

import com.tazatokri.catalog.UnitType;
import com.tazatokri.report.BusinessIntelligenceReport;
import com.tazatokri.report.DaySummaryController;
import com.tazatokri.report.DaySummaryService;
import com.tazatokri.report.DaySummaryService.DaySummary;
import com.tazatokri.report.DaySummaryService.Item;
import com.tazatokri.report.DaySummaryService.WarningCode;
import com.tazatokri.report.VegetableProfit;

class DaySummaryTests {

	private static final LocalDate TODAY = LocalDate.of(2026, 12, 22);

	private static BigDecimal d(String s) {
		return new BigDecimal(s);
	}

	/** revenue, gross profit, wastage qty, wastage cost, net profit; null cost = never bought */
	private static VegetableProfit.Line line(long id, String name, String sold, String revenue, String gross,
			String wasted, String wasteCost, String net) {
		return new VegetableProfit.Line(id, name, null, null, UnitType.KG, d(sold), d(revenue),
				gross == null ? null : d("10"), null, gross == null ? null : d(gross), null, d(wasted),
				wasteCost == null ? null : d(wasteCost), d("0"), net == null ? null : d(net),
				net != null && d(net).signum() < 0);
	}

	@Test
	void summarisesTheDayAndRaisesWarnings() {
		List<VegetableProfit.Line> lines = List.of(
				line(1, "Onion", "60", "1800", "480", "3", "66", "414"),
				line(2, "Tomato", "40", "1600", "600", "10", "250", "350"),
				// sold below cost today
				line(3, "Coriander", "30", "200", "-40", "0", "0", "-40"),
				line(4, "Yam", "5", "250", null, "0", null, null));
		List<Item> negative = List.of(new Item(9L, "Lemon", null, null, UnitType.PIECE, d("-4"), null));

		List<Item> slow = List.of(new Item(5L, "Methi", null, null, UnitType.BUNCH, d("8"), d("80")));

		DaySummary s = DaySummaryService.build(TODAY, d("4500"), d("4000"), 31, 9, lines, negative, 3,
				TODAY, d("-150"), slow, TODAY.minusDays(2));

		assertEquals(0, d("4500").compareTo(s.sales()));
		assertEquals(0, d("13").compareTo(s.changePercent())); // 12.5 rounds to 13
		assertEquals(31, s.counterBills());
		assertEquals("Onion", s.topSeller().nameEn());
		assertEquals("Tomato", s.mostWasted().nameEn()); // most money lost to wastage
		assertEquals(0, d("316").compareTo(s.wastageCost()));
		assertEquals(0, d("724").compareTo(s.profitAfterWastage())); // 414 + 350 - 40

		assertEquals(List.of(WarningCode.CASH_DIFFERENCE, WarningCode.CANCELLED_BILLS, WarningCode.BELOW_COST,
				WarningCode.SLOW_MOVERS, WarningCode.NEGATIVE_STOCK), s.warnings().stream().map(w -> w.code()).toList());
		assertEquals(0, d("-150").compareTo(s.warnings().get(0).amount()));
		assertEquals(3L, s.warnings().get(1).count());
		assertEquals("Coriander", s.warnings().get(2).items().get(0).nameEn());
		assertEquals("Methi", s.warnings().get(3).items().get(0).nameEn());
		assertEquals(0, d("80").compareTo(s.warnings().get(3).amount())); // stock value waiting to be sold
		assertEquals(TODAY.minusDays(2), s.warnings().get(3).date()); // "no sales since"
		assertEquals("Lemon", s.warnings().get(4).items().get(0).nameEn());
	}

	private static BusinessIntelligenceReport.ValuationLine stock(long id, String name, String qty, String value) {
		return new BusinessIntelligenceReport.ValuationLine(id, name, null, null, UnitType.KG, d(qty), null,
				value == null ? null : d(value));
	}

	@Test
	void slowMoversAreItemsInStockThatDidNotSell() {
		List<BusinessIntelligenceReport.ValuationLine> stock = List.of(
				stock(1, "Onion", "40", "800"), // sold recently: fine
				stock(2, "Methi", "6", "60"), // in stock, nothing sold
				stock(3, "Yam", "3", null), // in stock, nothing sold, cost unknown
				stock(4, "Lemon", "0", "0"), // nothing in stock: nothing to worry about
				stock(5, "Ginger", "-1", null), // below zero is a different warning
				stock(6, "Drumstick", "2", "90")); // in stock, sold zero (not missing from the map)
		Map<Long, BigDecimal> sold = Map.of(1L, d("12"), 6L, d("0"));

		List<Item> slow = DaySummaryService.slowMovers(stock, sold, Set.of());

		assertEquals(List.of("Drumstick", "Methi", "Yam"), slow.stream().map(Item::nameEn).toList());
		assertEquals(0, d("2").compareTo(slow.get(0).qty()));
		// bought this morning: it had no chance to sell yet
		assertEquals(List.of("Drumstick", "Yam"),
				DaySummaryService.slowMovers(stock, sold, Set.of(2L)).stream().map(Item::nameEn).toList());
	}

	@Test
	void aQuietDayHasNoWarnings() {
		DaySummary s = DaySummaryService.build(TODAY, d("0"), d("0"), 0, 0, List.of(), List.of(), 2, TODAY, d("99"),
				List.of(), TODAY.minusDays(2));
		assertTrue(s.warnings().isEmpty()); // 2 cancelled bills and a ₹99 difference are under the limits
		assertNull(s.changePercent()); // no sales yesterday, no percentage
		assertNull(s.topSeller());
		assertNull(s.mostWasted());
	}

	@Test
	void onlyTheOwnerCanSeeTheSummary() throws NoSuchMethodException {
		PreAuthorize rule = DaySummaryController.class.getMethod("daySummary").getAnnotation(PreAuthorize.class);
		assertEquals("hasRole('OWNER')", rule.value());
	}
}
