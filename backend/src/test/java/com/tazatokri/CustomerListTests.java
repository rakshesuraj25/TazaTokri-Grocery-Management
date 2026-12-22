package com.tazatokri;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.math.BigDecimal;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.security.access.prepost.PreAuthorize;

import com.tazatokri.ai.AiAssistantService;
import com.tazatokri.ai.CustomerListController;
import com.tazatokri.ai.CustomerListService;
import com.tazatokri.ai.CustomerListService.Line;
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
