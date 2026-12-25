package com.tazatokri.pricing;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

import org.junit.jupiter.api.Test;
import org.springframework.security.access.prepost.PreAuthorize;

import com.tazatokri.catalog.UnitType;
import com.tazatokri.catalog.Vegetable;
import com.tazatokri.forecast.SalesHistory;
import com.tazatokri.forecast.SalesHistory.Sold;
import com.tazatokri.pricing.PriceEffectService.Better;
import com.tazatokri.pricing.PriceEffectService.Line;
import com.tazatokri.pricing.PriceEffectService.Report;

/** Phase 11.3: cheaper days against dearer days, with made-up sales. */
class PriceEffectTests {

	private static final LocalDate TODAY = LocalDate.of(2027, 3, 1);
	private static final long TOMATO = 1, ONION = 2;

	private static Vegetable veg(long id, String name) {
		Vegetable v = new Vegetable();
		v.setId(id);
		v.setNameEn(name);
		v.setBaseUnit(UnitType.KG);
		return v;
	}

	private interface Kilos {
		double on(int day, double price);
	}

	/** Tomato costs 30 and 50 in turns of three days; onion always 20. */
	private static Report report(int days, Kilos tomato, Kilos onion, Map<Long, Double> cost) {
		TreeMap<LocalDate, Map<Long, Sold>> sold = new TreeMap<>();
		TreeMap<LocalDate, Double> tomatoPrices = new TreeMap<>();
		for (int i = 0; i < days; i++) {
			LocalDate d = TODAY.minusDays(days - i);
			double price = (i / 3) % 2 == 0 ? 30 : 50;
			tomatoPrices.put(d, price);
			Map<Long, Sold> day = new HashMap<>();
			double t = tomato.on(i, price), o = onion.on(i, price);
			if (t > 0) day.put(TOMATO, new Sold(t, t * price));
			if (o > 0) day.put(ONION, new Sold(o, o * 20));
			if (!day.isEmpty()) sold.put(d, day);
		}
		Map<Long, TreeMap<LocalDate, Double>> prices = Map.of(TOMATO, tomatoPrices, ONION,
				new TreeMap<>(Map.of(TODAY.minusDays(days), 20.0)));
		return PriceEffectService.build(new SalesHistory(sold, TODAY), prices, cost,
				List.of(veg(TOMATO, "Tomato"), veg(ONION, "Onion")));
	}

	@Test
	void showsThatADearPriceSoldLessAndEarnedLess() {
		Report r = report(60, (i, price) -> price == 30 ? 12 : 4, (i, p) -> 10, Map.of(TOMATO, 20.0));
		assertEquals(1, r.notEnough()); // onion never changed its price
		Line l = r.lines().get(0);
		assertEquals("Tomato", l.nameEn());
		assertEquals("30.00", l.cheaper().price().toPlainString());
		assertEquals("12.0", l.cheaper().soldPerDay().toPlainString());
		assertEquals("120", l.cheaper().leftPerDay().toPlainString()); // 12 × (30 − 20)
		assertEquals("4.0", l.dearer().soldPerDay().toPlainString());
		assertEquals("120", l.dearer().leftPerDay().toPlainString()); // 4 × (50 − 20)
		assertEquals(Better.NO_CLEAR_DIFFERENCE, l.better());
	}

	@Test
	void saysWhichPriceLeftMoreMoney() {
		Kilos steady = (i, p) -> 10;
		assertEquals(Better.DEARER, report(60, (i, p) -> p == 30 ? 12 : 9, steady, Map.of(TOMATO, 20.0)).lines().get(0).better());
		assertEquals(Better.CHEAPER, report(60, (i, p) -> p == 30 ? 12 : 2, steady, Map.of(TOMATO, 20.0)).lines().get(0).better());
	}

	@Test
	void aBusyShopIsNotMistakenForAGoodPrice() {
		// On the cheaper days the whole shop sells double, tomato no more than the rest.
		Report r = report(60, (i, p) -> p == 30 ? 20 : 10, (i, p) -> p == 30 ? 20 : 10, Map.of(TOMATO, 20.0));
		Line l = r.lines().get(0);
		assertEquals(l.cheaper().soldPerDay(), l.dearer().soldPerDay());
	}

	@Test
	void tooFewDaysOrUnknownCostAreSaidHonestly() {
		assertTrue(report(15, (i, p) -> 10, (i, p) -> 10, Map.of()).lines().isEmpty());
		Line l = report(60, (i, p) -> 10, (i, p) -> 10, Map.of()).lines().get(0);
		assertNull(l.cheaper().leftPerDay());
		assertEquals(Better.DEARER, l.better());
	}

	@Test
	void onlyTheOwnerSeesIt() throws NoSuchMethodException {
		assertEquals("hasRole('OWNER')",
				PriceEffectController.class.getMethod("effect").getAnnotation(PreAuthorize.class).value());
	}
}
