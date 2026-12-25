package com.tazatokri.forecast;

import java.time.DayOfWeek;
import java.time.LocalDate;

/**
 * Phase 11.1: does this vegetable sell more on some weekdays? The answer is a number to multiply the usual day
 * with: 1.4 for Sunday means 40% more than an average day. No AI, only averages.
 *
 * <p>It is used only after {@link #NEEDED_DAYS} days with sales, and only when it would have been closer than the
 * plain average on the last {@link #CHECK_DAYS} days. Until then everything stays as it was.
 */
public final class WeekdayPattern {

	public static final int NEEDED_DAYS = 60;
	static final int CHECK_DAYS = 28;
	private static final int PATTERN_DAYS = 84;
	private static final int LEVEL_DAYS = 30;
	/** A vegetable sold on fewer days than this has no weekday pattern worth trusting. */
	private static final int MIN_SOLD_DAYS = 20;
	private static final int MIN_WEEKS = 4;
	private static final double LEAST = 0.2;
	private static final double MOST = 2.5;

	/**
	 * How the pattern did against real sales. The two "miss" numbers say how far off each way was, in percent of a
	 * usual day; null while there is too little history to test.
	 */
	public record Check(boolean ready, int openDays, int neededDays, boolean inUse, Integer averageMiss,
			Integer weekdayMiss) {}

	private WeekdayPattern() {}

	/** What to multiply an average day with, learned only from days before {@code before}. */
	static double factor(SalesHistory h, long vegetableId, DayOfWeek weekday, LocalDate before) {
		int all = 0, same = 0, soldDays = 0;
		double sumAll = 0, sumSame = 0;
		for (LocalDate d = h.from(before.minusDays(PATTERN_DAYS)); d.isBefore(before); d = d.plusDays(1)) {
			double qty = h.sold(vegetableId, d).qty();
			all++;
			sumAll += qty;
			if (qty > 0) soldDays++;
			if (d.getDayOfWeek() == weekday) {
				same++;
				sumSame += qty;
			}
		}
		if (soldDays < MIN_SOLD_DAYS || same < MIN_WEEKS || sumAll <= 0) return 1;
		double raw = (sumSame / same) / (sumAll / all);
		// A few weeks can be luck, so the number is pulled towards 1 until more weeks agree.
		double careful = 1 + (raw - 1) * same / (same + 2.0);
		return Math.max(LEAST, Math.min(MOST, careful));
	}

	/** Pretends to stand on each of the last days, guesses that day both ways and compares with what was sold. */
	public static Check check(SalesHistory h) {
		int open = h.openDays();
		if (open < NEEDED_DAYS) return new Check(false, open, NEEDED_DAYS, false, null, null);
		LocalDate from = h.today().minusDays(CHECK_DAYS);
		double averageOff = 0, weekdayOff = 0;
		int guesses = 0;
		for (long id : h.vegetableIds()) {
			double usual = h.average(id, from, h.today().minusDays(1));
			if (usual <= 0) continue;
			for (LocalDate d = from; d.isBefore(h.today()); d = d.plusDays(1)) {
				double level = h.average(id, d.minusDays(LEVEL_DAYS), d.minusDays(1));
				double real = h.sold(id, d).qty();
				averageOff += Math.abs(level - real) / usual;
				weekdayOff += Math.abs(level * factor(h, id, d.getDayOfWeek(), d) - real) / usual;
				guesses++;
			}
		}
		if (guesses == 0) return new Check(false, open, NEEDED_DAYS, false, null, null);
		return new Check(true, open, NEEDED_DAYS, weekdayOff < averageOff,
				(int) Math.round(100 * averageOff / guesses), (int) Math.round(100 * weekdayOff / guesses));
	}
}
