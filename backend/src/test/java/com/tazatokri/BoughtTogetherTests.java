package com.tazatokri;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.junit.jupiter.api.Test;
import org.springframework.security.access.prepost.PreAuthorize;

import com.tazatokri.report.BoughtTogetherController;
import com.tazatokri.report.BoughtTogetherService;

/** Phase 5.3: often bought together. Ids: 1 onion, 2 tomato, 3 coriander, 4 methi, 5 lemon. */
class BoughtTogetherTests {

	private static List<Set<Long>> baskets(Set<Long> basket, int times, List<Set<Long>> into) {
		into.addAll(Collections.nCopies(times, basket));
		return into;
	}

	private static List<Set<Long>> shop() {
		List<Set<Long>> b = new ArrayList<>();
		baskets(Set.of(1L, 2L, 3L), 5, b); // onion + tomato + coriander, 5 times
		baskets(Set.of(1L, 2L), 3, b); // onion + tomato, 3 more
		baskets(Set.of(2L, 4L), 2, b); // tomato + methi, only twice: below the minimum
		baskets(Set.of(5L), 4, b); // lemon alone
		return b;
	}

	@Test
	void suggestsWhatIsMostOftenBoughtWithTheBasket() {
		List<Long> s = BoughtTogetherService.suggest(shop(), Set.of(1L), Set.of(1L, 2L, 3L, 4L, 5L), 4);
		assertEquals(List.of(2L, 3L), s); // tomato 8 times with onion, coriander 5
	}

	@Test
	void scoresAddUpAcrossTheBasketAndSkipWhatIsAlreadyIn() {
		List<Long> s = BoughtTogetherService.suggest(shop(), Set.of(2L, 3L), Set.of(1L, 2L, 3L, 4L, 5L), 4);
		assertEquals(List.of(1L), s); // onion: 8 with tomato + 5 with coriander; methi only twice, left out
	}

	@Test
	void neverSuggestsItemsThatAreOffOrNotInTheShop() {
		List<Long> s = BoughtTogetherService.suggest(shop(), Set.of(1L), Set.of(3L), 4); // tomato switched off
		assertEquals(List.of(3L), s);
		assertTrue(BoughtTogetherService.suggest(shop(), Set.of(5L), Set.of(1L, 2L, 3L), 4).isEmpty());
	}

	@Test
	void topPairsAreRankedAndRareOnesHidden() {
		List<Map.Entry<List<Long>, Long>> pairs = BoughtTogetherService.rankPairs(shop(), 10);
		assertEquals(List.of(1L, 2L), pairs.get(0).getKey());
		assertEquals(8L, pairs.get(0).getValue());
		assertEquals(3, pairs.size()); // onion-tomato, onion-coriander, tomato-coriander; tomato-methi too rare
		assertNull(pairs.stream().filter(p -> p.getKey().equals(List.of(2L, 4L))).findFirst().orElse(null));
	}

	@Test
	void ownerListIsOwnerOnlyAndShopSuggestionsArePublic() throws NoSuchMethodException {
		PreAuthorize rule = BoughtTogetherController.class.getMethod("pairs").getAnnotation(PreAuthorize.class);
		assertEquals("hasRole('OWNER')", rule.value());
		assertNull(BoughtTogetherController.class.getMethod("together", List.class).getAnnotation(PreAuthorize.class));
	}
}
