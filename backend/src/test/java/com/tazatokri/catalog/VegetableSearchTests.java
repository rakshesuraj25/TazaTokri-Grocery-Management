package com.tazatokri.catalog;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

import java.util.List;
import java.util.Set;
import java.util.TreeSet;
import java.util.stream.Collectors;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

/** What a customer types to find past orders, and the vegetables it can mean. */
class VegetableSearchTests {

	/** The shop's real list, with the names it really uses. */
	private static final List<Vegetable> SHOP = CatalogSeedService.DEFAULT_VEGETABLES.stream().map(seed -> {
		Vegetable v = new Vegetable();
		v.setNameEn(seed.nameEn());
		v.setNameMr(seed.nameMr());
		v.setNameHi(seed.nameHi());
		return v;
	}).toList();

	private static Set<String> found(String written, List<Vegetable> catalog) {
		return VegetableWords.search(written, catalog).stream().map(Vegetable::getNameEn)
				.collect(Collectors.toCollection(TreeSet::new));
	}

	@ParameterizedTest(name = "{0} finds {1}")
	@CsvSource(delimiter = '|', textBlock = """
			okra            | Okra (Bhendi)
			Lady Finger     | Okra (Bhendi)
			bhindi          | Okra (Bhendi)
			भेंडी             | Okra (Bhendi)
			भिंडी             | Okra (Bhendi)
			bhin            | Okra (Bhendi)
			भें               | Okra (Bhendi)
			bhendee         | Okra (Bhendi)
			tomatto         | Tomato
			टोमॅटो            | Tomato; Cherry Tomato
			onions          | Onion (Kanda); Spring Onion
			प्याज             | Onion (Kanda); Spring Onion
			कांदा पात         | Spring Onion
			हरी प्याज         | Spring Onion
			1 kg spinach    | Spinach (Palak)
			भोपळी मिरची       | Capsicum
			बंद गोभी          | Cabbage
			श्रावण घेवडा       | French Beans
			green chillies  | Green Chilli (Mirchi)
			moong           | Sprouted Moong
			मटकी             | Sprouted Matki
			sprouts         | Mixed Sprouts; Sprouted Chana; Sprouted Matki; Sprouted Moong
			math            | Amaranth (Math)
			""")
	void findsWhatWasMeant(String written, String names) {
		assertEquals(new TreeSet<>(List.of(names.split("; "))), found(written, SHOP));
	}

	@Test
	void aWordThatManyShareFindsThemAll() {
		assertEquals(10, found("gourd", SHOP).size());
	}

	@Test
	void aKnownWordIsNotTheBeginningOfAnother() {
		assertEquals(Set.of("Sorrel Leaves (Chuka)"), found("chuka", SHOP));
		assertEquals(Set.of("Beetroot"), found("chukandar", SHOP));
	}

	@Test
	void aVegetableThatIsNotOnTheListDoesNotBecomeAnother() {
		List<Vegetable> withoutGinger = SHOP.stream().filter(v -> !v.getNameEn().startsWith("Ginger")).toList();
		assertFalse(found("adrak", SHOP).isEmpty());
		assertEquals(Set.of(), found("adrak", withoutGinger));
	}

	@ParameterizedTest
	@ValueSource(strings = { "", "  ", "!?", "504", "५०४", "order 504", "apple", "refund", "डिलिव्हरी" })
	void otherTextFindsNoVegetable(String written) {
		assertEquals(Set.of(), found(written, SHOP));
	}
}
