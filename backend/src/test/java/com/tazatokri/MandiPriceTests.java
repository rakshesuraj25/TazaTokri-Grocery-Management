package com.tazatokri;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.springframework.security.access.prepost.PreAuthorize;

import com.tazatokri.catalog.UnitType;
import com.tazatokri.catalog.Vegetable;
import com.tazatokri.mandi.MandiCsv;
import com.tazatokri.mandi.MandiPrice;
import com.tazatokri.mandi.MandiPriceController;
import com.tazatokri.mandi.MandiPriceService;
import com.tazatokri.mandi.MandiPriceService.Comparison;
import com.tazatokri.mandi.MandiPriceService.Flag;
import com.tazatokri.mandi.MandiPriceService.Line;

/** Phase 5.6: mandi prices from a price file, compared with ours. Prices in files are per quintal. */
class MandiPriceTests {

	private static final LocalDate DAY = LocalDate.of(2026, 12, 22);

	private static BigDecimal d(String v) {
		return new BigDecimal(v);
	}

	@Test
	void readsAnAgmarknetFile() {
		String csv = """
				Sl no.,District Name,Market Name,Commodity,Variety,Grade,Min Price (Rs./Quintal),Max Price (Rs./Quintal),Modal Price (Rs./Quintal),Price Date
				1,Pune,Pune,Tomato,Hybrid,FAQ,"1,000","2,000","1,500",22 Dec 2026
				2,Pune,Pune,Onion,Red,FAQ,1800,2600,2200,22 Dec 2026
				3,Pune,Pune,Garlic,Other,FAQ,,,NR,22 Dec 2026
				""";
		MandiCsv.Result r = MandiCsv.parse(csv);
		assertEquals(2, r.rows().size());
		assertEquals(List.of(4), r.skipped()); // no modal price on line 4
		MandiCsv.Row tomato = r.rows().get(0);
		assertEquals(DAY, tomato.date());
		assertEquals("Pune", tomato.market());
		assertEquals("Hybrid", tomato.variety());
		assertEquals(0, d("1500").compareTo(tomato.modal()));
		assertEquals(0, d("1000").compareTo(tomato.min()));
	}

	@Test
	void readsADataGovFileWithColumnsInAnotherOrder() {
		String csv = """
				State,District,Market,Commodity,Commodity_Code,Variety,Grade,Arrival_Date,Min_x0020_Price,Max_x0020_Price,Modal_x0020_Price
				Maharashtra,Pune,Pune(Manjri),Coriander(Leaves),43,Coriander,FAQ,22/12/2026,500,1500,1000
				""";
		MandiCsv.Row row = MandiCsv.parse(csv).rows().get(0);
		assertEquals("Coriander(Leaves)", row.commodity()); // not the code column
		assertEquals(DAY, row.date());
		assertEquals(0, d("1000").compareTo(row.modal()));
	}

	@Test
	void aFileWithoutTheNeededColumnsIsRefused() {
		assertThrows(IllegalArgumentException.class, () -> MandiCsv.parse("name,price\nTomato,20\n"));
	}

	private static Vegetable veg(long id, String nameEn, UnitType unit) {
		Vegetable v = new Vegetable();
		v.setId(id);
		v.setNameEn(nameEn);
		v.setBaseUnit(unit);
		return v;
	}

	private static MandiPrice row(String market, String commodity, String modal) {
		MandiPrice p = new MandiPrice();
		p.setPriceDate(DAY);
		p.setMarket(market);
		p.setCommodity(commodity);
		p.setModalPrice(d(modal));
		p.setUploadedAt(LocalDateTime.of(2026, 12, 22, 9, 0));
		return p;
	}

	@Test
	void matchesNamesIncludingTheWordInBrackets() {
		List<Vegetable> shop = List.of(veg(1, "Tomato", UnitType.KG), veg(2, "Fenugreek (Methi)", UnitType.BUNCH),
				veg(3, "Spring onion", UnitType.BUNCH), veg(4, "Coriander", UnitType.BUNCH));
		assertEquals(1L, MandiPriceService.match("Tomato", shop).getId());
		assertEquals(2L, MandiPriceService.match("Methi(Leaves)", shop).getId());
		assertEquals(4L, MandiPriceService.match("Coriander(Leaves)", shop).getId());
		assertNull(MandiPriceService.match("Onion", shop)); // "Spring onion" is a different vegetable
	}

	@Test
	void matchesMandiSpellingsToOurNames() {
		String[] ours = { "Okra (Bhendi)", "Cucumber", "Radish (Mula)", "Capsicum", "Spring Onion", "Lemon (Limbu)",
				"Cluster Beans (Gawar)", "French Beans", "Green Peas (Matar)", "Pumpkin (Bhopla)",
				"Raw Banana (Kaccha Kela)", "Fresh Coriander", "Amaranth (Math)", "Ridge Gourd (Dodka)",
				"Snake Gourd (Padwal)", "Ivy Gourd (Tondli)", "Pointed Gourd (Parval)", "Onion (Kanda)",
				"Green Chilli (Mirchi)" };
		List<Vegetable> shop = new java.util.ArrayList<>();
		for (int i = 0; i < ours.length; i++) shop.add(veg(100 + i, ours[i], UnitType.KG));
		String[][] cases = { { "Bhindi(Ladies Finger)", "Okra (Bhendi)" }, { "Cucumbar(Kheera)", "Cucumber" },
				{ "Raddish", "Radish (Mula)" }, { "Chilly Capsicum", "Capsicum" }, { "Onion Green", "Spring Onion" },
				{ "Lime", "Lemon (Limbu)" }, { "Guar", "Cluster Beans (Gawar)" }, { "Beans", "French Beans" },
				{ "Peas Wet", "Green Peas (Matar)" }, { "Sweet Pumpkin", "Pumpkin (Bhopla)" },
				{ "Banana - Green", "Raw Banana (Kaccha Kela)" }, { "Coriander(Leaves)", "Fresh Coriander" },
				{ "Amaranthus", "Amaranth (Math)" }, { "Ridgeguard(Tori)", "Ridge Gourd (Dodka)" },
				{ "Snakeguard", "Snake Gourd (Padwal)" }, { "Little gourd(Kundru)", "Ivy Gourd (Tondli)" },
				{ "Pointed gourd(Parval)", "Pointed Gourd (Parval)" }, { "Onion", "Onion (Kanda)" } };
		for (String[] c : cases) {
			Vegetable v = MandiPriceService.match(c[0], shop);
			assertEquals(c[1], v == null ? null : v.getNameEn(), c[0]);
		}
		// Not vegetables we sell: seeds and fruit must stay unmatched.
		assertNull(MandiPriceService.match("Corriander seed", shop));
		assertNull(MandiPriceService.match("Banana", shop));
	}

	@Test
	void comparesPerKgAndFlagsBelowMandiAndVeryHigh() {
		List<Vegetable> shop = List.of(veg(1, "Tomato", UnitType.KG), veg(2, "Onion", UnitType.KG),
				veg(3, "Potato", UnitType.KG), veg(4, "Coriander", UnitType.BUNCH), veg(5, "Brinjal", UnitType.KG));
		List<MandiPrice> rows = List.of(
				row("Pune", "Tomato", "2000"), row("Vashi", "Tomato", "3000"), // avg ₹25/kg
				row("Pune", "Onion", "2000"), // ₹20/kg
				row("Pune", "Potato", "1500"), // ₹15/kg
				row("Pune", "Coriander(Leaves)", "1000"),
				row("Pune", "Brinjal", "1600"),
				row("Pune", "Garlic", "9000"));
		Map<Long, BigDecimal> ours = Map.of(1L, d("40"), 2L, d("18"), 3L, d("45"), 4L, d("10"));

		Comparison c = MandiPriceService.build(DAY, List.of(DAY), List.of("Pune", "Vashi"), null, rows, shop, ours);

		Line onion = c.lines().get(0); // problems first
		assertEquals("Onion", onion.nameEn());
		assertEquals(Flag.BELOW_MANDI, onion.flag());
		assertEquals(-10, onion.ourVsMandiPercent());
		Line potato = c.lines().stream().filter(l -> l.nameEn().equals("Potato")).findFirst().orElseThrow();
		assertEquals(Flag.HIGH, potato.flag()); // 45 > 2.5 x 15
		Line tomato = c.lines().stream().filter(l -> l.nameEn().equals("Tomato")).findFirst().orElseThrow();
		assertEquals(0, d("25").compareTo(tomato.mandiModalPerKg()));
		assertEquals(2, tomato.markets());
		assertEquals(Flag.OK, tomato.flag());
		assertEquals(Flag.NOT_PER_KG, c.lines().stream().filter(l -> l.nameEn().equals("Coriander")).findFirst().orElseThrow().flag());
		assertEquals(Flag.NO_OUR_PRICE, c.lines().stream().filter(l -> l.nameEn().equals("Brinjal")).findFirst().orElseThrow().flag());
		assertEquals(List.of("Garlic"), c.unmatched());
	}

	@Test
	void oneMarketCanBeChosen() {
		List<Vegetable> shop = List.of(veg(1, "Tomato", UnitType.KG));
		List<MandiPrice> rows = List.of(row("Pune", "Tomato", "2000"), row("Vashi", "Tomato", "3000"));
		Comparison c = MandiPriceService.build(DAY, List.of(DAY), List.of("Pune", "Vashi"), "Vashi", rows, shop, Map.of());
		assertEquals(0, d("30").compareTo(c.lines().get(0).mandiModalPerKg()));
	}

	@Test
	void onlyTheOwnerCanLoadOrSeeMandiPrices() throws NoSuchMethodException {
		assertEquals("hasRole('OWNER')", MandiPriceController.class
				.getMethod("importPrices", MandiPriceController.ImportRequest.class).getAnnotation(PreAuthorize.class).value());
		assertEquals("hasRole('OWNER')", MandiPriceController.class
				.getMethod("compare", LocalDate.class, String.class).getAnnotation(PreAuthorize.class).value());
	}
}
