package com.tazatokri;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.security.access.prepost.PreAuthorize;

import com.tazatokri.ai.AiAssistantService;
import com.tazatokri.ai.CustomerListController;
import com.tazatokri.ai.CustomerListService;
import com.tazatokri.ai.CustomerListService.Line;
import com.tazatokri.catalog.CatalogSeedService;
import com.tazatokri.catalog.UnitType;
import com.tazatokri.catalog.Vegetable;
import com.tazatokri.common.BadRequestException;

/** Phase 4.4: customer list → basket lines, rules only. */
class CustomerListTests {

	private static final AiAssistantService RULES = new AiAssistantService(null, null, null, null, null, null, null);

	private static final List<Vegetable> CATALOG = List.of(
			veg(1, "Onion", "कांदा", "प्याज", UnitType.KG),
			veg(2, "Tomato", "टोमॅटो", "टमाटर", UnitType.KG),
			veg(3, "Potato", "बटाटा", "आलू", UnitType.KG),
			veg(4, "Coriander Leaves", "कोथिंबीर", "हरा धनिया", UnitType.BUNCH),
			veg(5, "Ginger", "आले", "अदरक", UnitType.KG),
			veg(6, "Lemon", "लिंबू", "नींबू", UnitType.PIECE),
			veg(7, "Fenugreek Leaves (Methi)", "मेथी", "मेथी", UnitType.BUNCH),
			veg(8, "Green Chilli", "हिरवी मिरची", "हरी मिर्च", UnitType.KG));

	private static List<Line> read(String text) {
		return CustomerListService.read(text, CATALOG, RULES).lines();
	}

	private static void assertLine(Line l, long vegId, String qty, boolean given) {
		assertEquals(vegId, l.vegetableId(), "vegetable for: " + l.text());
		assertEquals(0, new BigDecimal(qty).compareTo(l.quantity()), "quantity for: " + l.text());
		assertEquals(given, l.quantityGiven(), "amount written for: " + l.text());
	}

	@Test
	void readsEnglishAndHinglishLists() {
		List<Line> lines = read("2 kg onion\nTomato 500 gm\n1. aloo 3kg\nkothimbir - 2 bunch\n2 dozen lemons");
		assertEquals(5, lines.size());
		assertLine(lines.get(0), 1, "2", true);
		assertLine(lines.get(1), 2, "0.5", true);
		assertLine(lines.get(2), 3, "3", true);
		assertLine(lines.get(3), 4, "2", true);
		assertLine(lines.get(4), 6, "24", true);
		assertEquals(UnitType.PIECE, lines.get(4).unit());
	}

	@Test
	void readsMarathiListWithEverydayAmounts() {
		List<Line> lines = read("अर्धा किलो कांदा, पाव किलो आले, १ जुडी कोथिंबीर, दीड किलो बटाटा, 1/2 kg टोमॅटो");
		assertEquals(5, lines.size());
		assertLine(lines.get(0), 1, "0.5", true);
		assertLine(lines.get(1), 5, "0.25", true);
		assertLine(lines.get(2), 4, "1", true);
		assertLine(lines.get(3), 3, "1.5", true);
		assertLine(lines.get(4), 2, "0.5", true);
	}

	@Test
	void readsHindiList() {
		List<Line> lines = read("आधा किलो टमाटर\n2 किलो प्याज\n250 ग्राम अदरक\nढाई किलो आलू\nहरी मिर्च 100 ग्राम");
		assertEquals(5, lines.size());
		assertLine(lines.get(0), 2, "0.5", true);
		assertLine(lines.get(1), 1, "2", true);
		assertLine(lines.get(2), 5, "0.25", true);
		assertLine(lines.get(3), 3, "2.5", true);
		assertLine(lines.get(4), 8, "0.1", true);
	}

	@Test
	void flagsGuessedAmountsAndUnknownItems() {
		List<Line> lines = read("methi\nonion\n1 kg kothimbir\npaneer 200 gm");
		assertLine(lines.get(0), 7, "1", false); // no amount written
		assertLine(lines.get(1), 1, "1", false); // no amount written → 1 kg guessed
		assertLine(lines.get(2), 4, "1", false); // a weight for a bunch item → check it
		Line paneer = lines.get(3);
		assertNull(paneer.vegetableId());
		assertNull(paneer.quantity());
		assertEquals("UNMATCHED", paneer.confidence());
		assertEquals("paneer 200 gm", paneer.text());
	}

	/** The shop's real list, with the names it really uses. */
	private static final List<Vegetable> SHOP = shop();

	private static List<Vegetable> shop() {
		List<Vegetable> all = new ArrayList<>();
		for (CatalogSeedService.SeedVegetable s : CatalogSeedService.DEFAULT_VEGETABLES) {
			all.add(veg(all.size() + 1, s.nameEn(), s.nameMr(), s.nameHi(), s.baseUnit()));
		}
		return all;
	}

	private static Line inShop(String text) {
		return CustomerListService.read(text, SHOP, RULES).lines().get(0);
	}

	private static String nameOf(Long id) {
		return id == null ? null : SHOP.get(id.intValue() - 1).getNameEn();
	}

	@ParameterizedTest
	@CsvSource({ "vangi, Brinjal (Vangi)", "baingan, Brinjal (Vangi)", "kothimbir, Fresh Coriander", "bhindi, Okra (Bhendi)",
			"methi, Fenugreek (Methi)", "hara pyaz, Spring Onion", "pyaz, Onion (Kanda)", "फ्लॉवर, Cauliflower",
			"कढीपत्ता, Curry Leaves", "lal kobi, Red Cabbage", "kobi, Cabbage", "अळूची पाने, Colocasia Leaves (Aluchi Pane)",
			"alu, Potato (Batata)", "kairi, Raw Mango (Kairi)", "shimla mirch, Capsicum", "ओली हळद, Fresh Turmeric" })
	void everydayWordsFindTheShopsOwnNames(String word, String expected) {
		Line line = inShop("1 kg " + word);
		assertEquals(expected, nameOf(line.vegetableId()));
		assertEquals("HIGH", line.confidence());
	}

	@Test
	void everyVegetableOfTheShopIsFoundByEachOfItsNames() {
		for (Vegetable v : SHOP) {
			for (String name : List.of(v.getNameEn(), v.getNameMr(), v.getNameHi())) {
				assertEquals(v.getNameEn(), nameOf(inShop("2 " + name).vegetableId()), name);
			}
		}
	}

	@ParameterizedTest(name = "{0} is {1}")
	@CsvSource(delimiter = '|', textBlock = """
			moong 250 g         | Sprouted Moong
			पाव किलो मटकी        | Sprouted Matki
			100 ग्राम काला चना    | Sprouted Chana
			sprouts 500g        | Mixed Sprouts
			""")
	void sproutsAreFoundByEverydayWords(String text, String name) {
		assertEquals(name, nameOf(inShop(text).vegetableId()));
	}

	/** The shop sells sprouts, not dry pulses. */
	@ParameterizedTest
	@ValueSource(strings = { "moong dal 1 kg", "1 kg chana dal", "मूग डाळ 1 किलो", "चना दाल 500 ग्राम", "1 kg mung daal" })
	void dalIsNeverTakenForSprouts(String text) {
		assertNull(inShop(text).vegetableId());
	}

	/** The rate board beside the list writes these lines: the amount with the app's own unit words, then the name. */
	@Test
	void everyLineOfTheRateBoardIsReadExactly() {
		for (Vegetable v : SHOP) {
			String[] names = { v.getNameEn(), v.getNameMr(), v.getNameHi() };
			String[][] units = switch (v.getBaseUnit()) {
				case KG -> new String[][] { { "kg", "किग्रॅ", "किग्रा" }, { "g", "ग्रॅम", "ग्राम" } };
				case BUNCH -> new String[][] { { "bunch", "जुडी", "गड्डी" } };
				default -> new String[][] { { "pc", "नग", "पीस" } };
			};
			for (int language = 0; language < names.length; language++) {
				boolean byWeight = v.getBaseUnit() == UnitType.KG;
				assertBoardLine((byWeight ? "1.5 " : "3 ") + units[0][language], byWeight ? "1.5" : "3", names[language], v);
				if (byWeight) {
					assertBoardLine("500 " + units[1][language], "0.5", names[language], v);
				}
			}
		}
	}

	private static void assertBoardLine(String amount, String quantity, String name, Vegetable expected) {
		Line line = inShop(amount + " " + name);
		assertLine(line, expected.getId(), quantity, true);
		assertEquals("HIGH", line.confidence(), "sure about: " + line.text());
	}

	@ParameterizedTest
	@CsvSource({ "1 kg alo, Potato (Batata)", "3 kg bengan, Brinjal (Vangi)", "tamater 500 gm, Tomato", "लसुण 250 ग्राम, Garlic (Lasun)",
			"1 kg brinjel, Brinjal (Vangi)" })
	void aSmallSpellingMistakeIsReadButMustBeChecked(String text, String expected) {
		Line line = inShop(text);
		assertEquals(expected, nameOf(line.vegetableId()));
	}

	@Test
	void anUnclearWordGetsSuggestionsAndKeepsTheWrittenAmount() {
		Line line = inShop("3methikade 1kg");
		assertNull(line.vegetableId());
		assertEquals("UNMATCHED", line.confidence());
		assertEquals("Fenugreek (Methi)", nameOf(line.suggestions().get(0)));
		assertEquals(0, BigDecimal.ONE.compareTo(line.writtenQuantity()));
		assertEquals("KG", line.writtenUnit());
	}

	@Test
	void aKnownVegetableTheShopDoesNotSellIsNotReplacedByAnother() {
		List<Vegetable> small = SHOP.stream().filter(v -> !v.getNameEn().equals("Spring Onion")).toList();
		Line line = CustomerListService.read("2 hara pyaz", small, RULES).lines().get(0);
		assertNull(line.vegetableId());
	}

	@Test
	void refusesEmptyOrOversizedLists() {
		assertThrows(BadRequestException.class, () -> read("   "));
		assertThrows(BadRequestException.class, () -> read("onion\n".repeat(300)));
		assertThrows(BadRequestException.class, () -> read("a\n".repeat(45)));
	}

	@Test
	void customersAndShopUsersCanUseIt() {
		PreAuthorize rule = CustomerListController.class.getAnnotation(PreAuthorize.class);
		assertTrue(rule.value().contains("CUSTOMER"));
		assertFalse(rule.value().contains("DELIVERY"));
	}

	private static Vegetable veg(long id, String en, String mr, String hi, UnitType unit) {
		Vegetable v = new Vegetable();
		v.setId(id);
		v.setNameEn(en);
		v.setNameMr(mr);
		v.setNameHi(hi);
		v.setBaseUnit(unit);
		return v;
	}
}
