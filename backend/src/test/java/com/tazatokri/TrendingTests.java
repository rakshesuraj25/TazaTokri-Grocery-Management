package com.tazatokri;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;

import org.junit.jupiter.api.Test;
import org.springframework.security.access.prepost.PreAuthorize;

import com.tazatokri.report.BasketHistory.Basket;
import com.tazatokri.report.BoughtTogetherController;
import com.tazatokri.report.TrendingService;
import com.tazatokri.report.TrendingService.Trend;

/** Phase 5.5: trending this week. Ids: 1 onion, 2 mango, 3 methi, 4 lemon. */
class TrendingTests {

	private static final LocalDate TODAY = LocalDate.of(2026, 12, 23);
	private static final Set<Long> ALL = Set.of(1L, 2L, 3L, 4L);

	/** {@code count} baskets of one item, {@code daysAgo} days before today. */
	private static void add(List<Basket> into, long id, int daysAgo, int count) {
		for (int i = 0; i < count; i++) into.add(new Basket(TODAY.minusDays(daysAgo), Set.of(id)));
	}

	private static List<Basket> shop() {
		List<Basket> b = new ArrayList<>();
		add(b, 1, 2, 20); add(b, 1, 10, 20); add(b, 1, 17, 20); add(b, 1, 24, 20); // onion steady: 20 a week
		add(b, 2, 1, 12); add(b, 2, 12, 3); // mango: 12 now, 1 a week before (season starting)
		add(b, 3, 0, 9); add(b, 3, 6, 3); add(b, 3, 9, 6); add(b, 3, 15, 6); add(b, 3, 20, 6); // methi 12 vs 6
		add(b, 4, 3, 4); // lemon: new, but only 4 baskets
		return b;
	}

	@Test
	void picksItemsClearlyAboveTheirUsualWeek() {
		List<Trend> t = TrendingService.find(shop(), TODAY, ALL);
		assertEquals(List.of(2L, 3L), t.stream().map(Trend::vegetableId).toList()); // mango rises most, then methi
		assertEquals(12, t.get(0).thisWeek());
		assertEquals(1.0, t.get(0).usualWeek(), 0.001);
	}

	@Test
	void steadyBestSellersAndTinyCountsAreNotTrends() {
		List<Long> ids = TrendingService.find(shop(), TODAY, ALL).stream().map(Trend::vegetableId).toList();
		assertTrue(!ids.contains(1L)); // onion sells most but the same every week
		assertTrue(!ids.contains(4L)); // under 5 baskets
	}

	@Test
	void onlyItemsOnSaleAndOnlyThePastFourWeeksCount() {
		assertEquals(List.of(3L), TrendingService.find(shop(), TODAY, Set.of(1L, 3L)).stream().map(Trend::vegetableId).toList());
		List<Basket> old = new ArrayList<>(shop());
		add(old, 2, 40, 300); // a huge month long ago does not change the usual week
		assertEquals(2L, TrendingService.find(old, TODAY, ALL).get(0).vegetableId());
	}

	@Test
	void trendingIsPublic() throws NoSuchMethodException {
		assertNull(BoughtTogetherController.class.getMethod("trending").getAnnotation(PreAuthorize.class));
	}
}
