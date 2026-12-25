package com.tazatokri.forecast;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.OptionalDouble;

import org.springframework.stereotype.Service;

import com.tazatokri.catalog.Vegetable;
import com.tazatokri.forecast.FestivalCalendar.Festival;

/**
 * Phase 11.1 and 11.2: how much of each vegetable to expect on the coming days. It starts from the average day the
 * app already used, then changes it for the weekday and for a festival. With too little history both stay at 1.
 */
@Service
public class DemandForecast {

	private static final int SHOW_FESTIVALS_DAYS = 10;

	/** One vegetable people usually buy for a festival, from our own catalog. */
	public record FestivalItem(Long vegetableId, String nameEn, String nameMr, String nameHi) {}

	/**
	 * {@code inList}: the bought days include this festival. {@code learnedItems}: for how many of the vegetables the
	 * shop's own earlier sales decide; for the others the owner's extra percent does.
	 */
	public record FestivalNote(String key, Map<String, String> name, LocalDate from, LocalDate to, boolean inList,
			int learnedItems, List<FestivalItem> items) {}

	private final DailySales sales;
	private final FestivalCalendar calendar;
	private final Clock clock;

	public DemandForecast(DailySales sales, FestivalCalendar calendar, Clock clock) {
		this.sales = sales;
		this.calendar = calendar;
		this.clock = clock;
	}

	/** Everything needed for one stretch of days, worked out once. */
	public Plan plan(LocalDate from, int days, int festivalExtraPercent, Collection<Vegetable> vegetables) {
		return new Plan(sales.history(), calendar, LocalDate.now(clock), from, days, festivalExtraPercent, vegetables);
	}

	public static final class Plan {

		private final SalesHistory history;
		private final FestivalCalendar calendar;
		private final LocalDate from;
		private final int days;
		private final double extra;
		private final WeekdayPattern.Check check;
		private final Map<Long, String> names = new HashMap<>();
		private final List<Festival> inList;
		private final Map<String, OptionalDouble> learned = new HashMap<>();
		private final List<FestivalNote> notes = new ArrayList<>();

		Plan(SalesHistory history, FestivalCalendar calendar, LocalDate today, LocalDate from, int days,
				int festivalExtraPercent, Collection<Vegetable> vegetables) {
			this.history = history;
			this.calendar = calendar;
			this.from = from;
			this.days = days;
			this.extra = festivalExtraPercent / 100.0;
			this.check = WeekdayPattern.check(history);
			vegetables.forEach(v -> names.put(v.getId(), v.getNameEn()));
			LocalDate last = from.plusDays(days - 1L);
			this.inList = calendar.between(from, last);
			for (Festival f : calendar.between(today, today.plusDays(SHOW_FESTIVALS_DAYS))) {
				List<FestivalItem> items = vegetables.stream()
						.filter(v -> calendar.usuallyBought(f.kind(), v.getNameEn()))
						.map(v -> new FestivalItem(v.getId(), v.getNameEn(), v.getNameMr(), v.getNameHi())).toList();
				notes.add(new FestivalNote(f.key(), f.name(), f.from(), f.to(), inList.contains(f),
						(int) items.stream().filter(i -> learnedFor(f.kind(), i.vegetableId()).isPresent()).count(), items));
			}
		}

		private OptionalDouble learnedFor(String kind, long vegetableId) {
			return learned.computeIfAbsent(kind + ":" + vegetableId,
					k -> FestivalEffect.learned(history, calendar.all(), kind, vegetableId));
		}

		/** What to multiply that day with because of a festival; 1 when there is none for this vegetable. */
		private double festival(long vegetableId, LocalDate day) {
			double most = 1;
			boolean any = false;
			for (Festival f : inList) {
				if (!f.buysOn(day) || !calendar.usuallyBought(f.kind(), names.get(vegetableId))) continue;
				double factor = learnedFor(f.kind(), vegetableId).orElse(1 + extra);
				most = any ? Math.max(most, factor) : factor;
				any = true;
			}
			return most;
		}

		/** Expected sales for the whole stretch, from the average day. */
		public BigDecimal expected(long vegetableId, BigDecimal averageDay) {
			double sum = 0;
			for (int i = 0; i < days; i++) {
				LocalDate day = from.plusDays(i);
				double weekday = check.inUse()
						? WeekdayPattern.factor(history, vegetableId, day.getDayOfWeek(), history.today()) : 1;
				sum += weekday * festival(vegetableId, day);
			}
			return averageDay.multiply(BigDecimal.valueOf(sum)).setScale(3, RoundingMode.HALF_UP);
		}

		public boolean forFestival(long vegetableId) {
			for (int i = 0; i < days; i++) if (festival(vegetableId, from.plusDays(i)) != 1) return true;
			return false;
		}

		public WeekdayPattern.Check check() {
			return check;
		}

		public List<FestivalNote> festivals() {
			return List.copyOf(notes);
		}

		public LocalDate festivalDatesUntil() {
			return calendar.lastDay();
		}
	}
}
