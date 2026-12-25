package com.tazatokri.forecast;

import java.time.LocalDate;
import java.util.List;
import java.util.OptionalDouble;

import com.tazatokri.forecast.FestivalCalendar.Festival;

/** Phase 11.2: how much more a vegetable really sold in this shop on earlier days of the same kind. */
final class FestivalEffect {

	/** Fewer earlier festivals than this can be luck. */
	static final int MIN_TIMES = 3;
	private static final int BEFORE_DAYS = 30;
	private static final double LEAST = 0.5;
	private static final double MOST = 3;

	private FestivalEffect() {}

	/** Empty when the shop has seen fewer than {@link #MIN_TIMES} such festivals with this vegetable. */
	static OptionalDouble learned(SalesHistory h, List<Festival> all, String kind, long vegetableId) {
		if (h.days().isEmpty()) return OptionalDouble.empty();
		int times = 0;
		double real = 0, usual = 0;
		for (Festival f : all) {
			LocalDate eve = f.from().minusDays(1);
			if (!f.kind().equals(kind) || !f.to().isBefore(h.today())) continue;
			// Two weeks before it are needed to know what a usual day was.
			if (eve.minusDays(14).isBefore(h.days().firstKey())) continue;
			double day = h.average(vegetableId, eve.minusDays(BEFORE_DAYS), eve.minusDays(1));
			if (day <= 0) continue;
			times++;
			for (LocalDate d = eve; !d.isAfter(f.to()); d = d.plusDays(1)) {
				real += h.sold(vegetableId, d).qty();
				usual += day;
			}
		}
		if (times < MIN_TIMES) return OptionalDouble.empty();
		double careful = 1 + (real / usual - 1) * times / (times + 2.0);
		return OptionalDouble.of(Math.max(LEAST, Math.min(MOST, careful)));
	}
}
