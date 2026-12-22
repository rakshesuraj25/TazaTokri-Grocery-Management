package com.tazatokri;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;

import com.tazatokri.catalog.UnitType;
import com.tazatokri.catalog.Vegetable;
import com.tazatokri.report.VegetableProfit;
import com.tazatokri.report.VegetableProfit.Line;

class VegetableProfitTests {

	private static Vegetable veg(long id, String name, UnitType unit) {
		Vegetable v = new Vegetable();
		v.setId(id);
		v.setNameEn(name);
		v.setNameMr(name + "-mr");
		v.setBaseUnit(unit);
		return v;
	}

	private static BigDecimal d(String s) {
		return new BigDecimal(s);
	}

	@Test
	void profitMarginAndWastagePerVegetable() {
		Map<Long, Vegetable> vegs = Map.of(
				1L, veg(1, "Tomato", UnitType.KG),
				2L, veg(2, "Coriander", UnitType.BUNCH),
				3L, veg(3, "Yam", UnitType.KG),
				4L, veg(4, "Potato", UnitType.KG),
				5L, veg(5, "Lemon", UnitType.PIECE));
		List<Line> lines = VegetableProfit.build(vegs,
				Map.of(1L, d("40"), 2L, d("30"), 3L, d("5")),
				Map.of(1L, d("1600"), 2L, d("300"), 3L, d("250")),
				// Potato: only wasted, never sold; Lemon: nothing at all
				Map.of(1L, d("10"), 2L, d("20"), 4L, d("2"), 5L, d("0")),
				Map.of(1L, d("25"), 2L, d("8"), 4L, d("20")));

		assertEquals(4, lines.size()); // Lemon left out

		// Coriander: revenue 300, cost 30*8=240, gross 60, wastage 20*8=160 -> net -100 (losing money) -> first
		Line coriander = lines.get(0);
		assertEquals("Coriander", coriander.nameEn());
		assertTrue(coriander.lossMaking());
		assertEquals(0, d("-100").compareTo(coriander.netProfit()));
		assertEquals(0, d("20.0").compareTo(coriander.marginPercent()));
		assertEquals(0, d("40.0").compareTo(coriander.wastagePercent())); // 20 / (30 + 20)
		assertEquals("Coriander-mr", coriander.nameMr());

		// Potato: wasted 2 kg at 20 -> net -40, no sales
		Line potato = lines.get(1);
		assertEquals("Potato", potato.nameEn());
		assertTrue(potato.lossMaking());
		assertEquals(0, d("-40").compareTo(potato.netProfit()));
		assertNull(potato.marginPercent());
		assertEquals(0, d("100.0").compareTo(potato.wastagePercent()));

		// Tomato: revenue 1600, cost 40*25=1000, gross 600, wastage 250 -> net 350
		Line tomato = lines.get(2);
		assertEquals("Tomato", tomato.nameEn());
		assertFalse(tomato.lossMaking());
		assertEquals(0, d("600").compareTo(tomato.grossProfit()));
		assertEquals(0, d("37.5").compareTo(tomato.marginPercent()));
		assertEquals(0, d("250").compareTo(tomato.wastageCost()));
		assertEquals(0, d("350").compareTo(tomato.netProfit()));
		assertEquals(0, d("20.0").compareTo(tomato.wastagePercent())); // 10 / (40 + 10)

		// Yam: never bought through a purchase entry -> no cost, profit unknown, listed last
		Line yam = lines.get(3);
		assertEquals("Yam", yam.nameEn());
		assertNull(yam.unitCost());
		assertNull(yam.netProfit());
		assertFalse(yam.lossMaking());
		assertEquals(0, d("250").compareTo(yam.revenue()));
	}
}
