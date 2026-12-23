package com.tazatokri.report;

import java.time.Clock;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.tazatokri.catalog.Vegetable;
import com.tazatokri.catalog.VegetableRepository;

/**
 * Phase 5.5: vegetables selling clearly more this week than usual. Counts the baskets (orders and counter
 * bills) each vegetable was in during the last 7 days and compares with its average week in the 3 weeks
 * before. No AI, no customer data.
 */
@Service
public class TrendingService {

	public static final int WEEK = 7;
	public static final int BASELINE_WEEKS = 3;
	/** At least this many baskets this week, so 1 → 3 sales is not called a trend. */
	public static final int MIN_BASKETS = 5;
	/** This week must be at least 30% above the usual week. */
	public static final double MIN_RISE = 1.3;
	public static final int MAX_ITEMS = 6;

	public record Trend(Long vegetableId, long thisWeek, double usualWeek) {}

	private final BasketHistory history;
	private final VegetableRepository vegetables;
	private final Clock clock;

	public TrendingService(BasketHistory history, VegetableRepository vegetables, Clock clock) {
		this.history = history;
		this.vegetables = vegetables;
		this.clock = clock;
	}

	/** Ids of trending vegetables on sale now, strongest rise first. */
	@Transactional(readOnly = true)
	public List<Long> trendingIds() {
		Set<Long> onSale = vegetables.findByActiveTrueOrderByNameEnAsc().stream()
				.filter(Vegetable::isAvailable).map(Vegetable::getId).collect(Collectors.toSet());
		return find(history.recent(), LocalDate.now(clock), onSale).stream().map(Trend::vegetableId).toList();
	}

	/** Pure: today counts as part of "this week" (today and the 6 days before). */
	public static List<Trend> find(List<BasketHistory.Basket> baskets, LocalDate today, Set<Long> allowed) {
		LocalDate weekStart = today.minusDays(WEEK - 1L);
		LocalDate baseStart = weekStart.minusDays((long) WEEK * BASELINE_WEEKS);
		Map<Long, Long> now = new HashMap<>();
		Map<Long, Long> before = new HashMap<>();
		for (BasketHistory.Basket b : baskets) {
			if (b.day().isAfter(today) || b.day().isBefore(baseStart)) continue;
			Map<Long, Long> target = b.day().isBefore(weekStart) ? before : now;
			for (Long id : b.vegetableIds()) target.merge(id, 1L, Long::sum);
		}
		return now.entrySet().stream()
				.filter(e -> allowed.contains(e.getKey()) && e.getValue() >= MIN_BASKETS)
				.map(e -> new Trend(e.getKey(), e.getValue(), before.getOrDefault(e.getKey(), 0L) / (double) BASELINE_WEEKS))
				.filter(t -> t.thisWeek() >= MIN_RISE * t.usualWeek())
				// +1 keeps a brand-new item from beating everything just because it had zero before
				.sorted(Comparator.comparingDouble((Trend t) -> (t.thisWeek() + 1) / (t.usualWeek() + 1)).reversed()
						.thenComparing(Trend::thisWeek, Comparator.reverseOrder())
						.thenComparing(Trend::vegetableId))
				.limit(MAX_ITEMS)
				.toList();
	}
}
