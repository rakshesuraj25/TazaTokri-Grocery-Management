package com.tazatokri.forecast;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.math.BigDecimal;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.function.ToDoubleFunction;

import org.junit.jupiter.api.Test;

import com.tazatokri.catalog.Vegetable;
import com.tazatokri.forecast.DemandForecast.FestivalNote;
import com.tazatokri.forecast.DemandForecast.Plan;
import com.tazatokri.forecast.FestivalCalendar.Festival;
import com.tazatokri.forecast.SalesHistory.Sold;

import tools.jackson.databind.ObjectMapper;

/** Phase 11.1 and 11.2: weekday pattern and festival buying, with made-up sales. */
class DemandForecastTests {

	private static final long TOMATO = 1, POTATO = 2;
	private static final FestivalCalendar CALENDAR = new FestivalCalendar(new ObjectMapper());

	private static SalesHistory history(LocalDate today, int days, long veg, ToDoubleFunction<LocalDate> kilos) {
		TreeMap<LocalDate, Map<Long, Sold>> map = new TreeMap<>();
		for (LocalDate d = today.minusDays(days); d.isBefore(today); d = d.plusDays(1)) {
			double kg = kilos.applyAsDouble(d);
			if (kg > 0) map.computeIfAbsent(d, x -> new HashMap<>()).put(veg, new Sold(kg, kg * 40));
		}
		return new SalesHistory(map, today);
	}

	private static double sundayRush(LocalDate d) {
		return d.getDayOfWeek() == DayOfWeek.SUNDAY ? 20 : 10;
	}

	private static Vegetable veg(long id, String nameEn) {
		Vegetable v = new Vegetable();
		v.setId(id);
		v.setNameEn(nameEn);
		return v;
	}

	private static double kg(BigDecimal b) {
		return b.doubleValue();
	}

	@Test
	void beforeSixtyDaysWithSalesNothingChanges() {
		LocalDate today = LocalDate.of(2027, 2, 20);
		SalesHistory h = history(today, 59, TOMATO, DemandForecastTests::sundayRush);
		WeekdayPattern.Check c = WeekdayPattern.check(h);
		assertFalse(c.ready());
		assertFalse(c.inUse());
		assertEquals(59, c.openDays());
		assertNull(c.averageMiss());
		// 21 Feb 2027 is a Sunday: still the plain average
		Plan plan = new Plan(h, CALENDAR, today, today.plusDays(1), 1, 0, List.of(veg(TOMATO, "Tomato")));
		assertEquals(10, kg(plan.expected(TOMATO, BigDecimal.TEN)), 0.001);
	}

	@Test
	void aSundayRushIsLearnedAndBeatsTheAverage() {
		LocalDate today = LocalDate.of(2027, 2, 20);
		SalesHistory h = history(today, 90, TOMATO, DemandForecastTests::sundayRush);
		WeekdayPattern.Check c = WeekdayPattern.check(h);
		assertTrue(c.ready());
		assertTrue(c.inUse());
		assertTrue(c.weekdayMiss() < c.averageMiss(), c.toString());
		Plan sunday = new Plan(h, CALENDAR, today, today.plusDays(1), 1, 0, List.of(veg(TOMATO, "Tomato")));
		Plan monday = new Plan(h, CALENDAR, today, today.plusDays(2), 1, 0, List.of(veg(TOMATO, "Tomato")));
		BigDecimal usual = new BigDecimal("11.4");
		assertTrue(kg(sunday.expected(TOMATO, usual)) > 16, "Sunday sells about 20 kg");
		assertTrue(kg(monday.expected(TOMATO, usual)) < 11, "Monday sells about 10 kg");
	}

	@Test
	void withoutAPatternTheAverageStaysInUse() {
		LocalDate today = LocalDate.of(2027, 2, 20);
		SalesHistory h = history(today, 90, TOMATO, d -> 10);
		WeekdayPattern.Check c = WeekdayPattern.check(h);
		assertTrue(c.ready());
		assertFalse(c.inUse(), "the pattern must be better, not only as good");
		Plan plan = new Plan(h, CALENDAR, today, today.plusDays(1), 3, 0, List.of(veg(TOMATO, "Tomato")));
		assertEquals(30, kg(plan.expected(TOMATO, BigDecimal.TEN)), 0.001);
	}

	@Test
	void aRareVegetableGetsNoPattern() {
		LocalDate today = LocalDate.of(2027, 2, 20);
		SalesHistory h = history(today, 90, TOMATO, d -> d.getDayOfWeek() == DayOfWeek.SUNDAY ? 5 : 0);
		assertEquals(1, WeekdayPattern.factor(h, TOMATO, DayOfWeek.SUNDAY, today));
	}

	@Test
	void theOwnersExtraCountsForFestivalVegetablesOnly() {
		// 14 July 2027 is Ashadhi Ekadashi, a fasting day
		LocalDate eve = LocalDate.of(2027, 7, 13);
		SalesHistory none = new SalesHistory(new TreeMap<>(), eve.minusDays(1));
		List<Vegetable> vegetables = List.of(veg(TOMATO, "Tomato"), veg(POTATO, "Potato (Batata)"));
		Plan plan = new Plan(none, CALENDAR, eve.minusDays(1), eve, 1, 50, vegetables);
		assertEquals(15, kg(plan.expected(POTATO, BigDecimal.TEN)), 0.001);
		assertEquals(10, kg(plan.expected(TOMATO, BigDecimal.TEN)), 0.001);
		assertTrue(plan.forFestival(POTATO));
		assertFalse(plan.forFestival(TOMATO));
		FestivalNote note = plan.festivals().get(0);
		assertEquals("Ashadhi Ekadashi", note.name().get("en"));
		assertTrue(note.inList());
		assertEquals(0, note.learnedItems());
		assertEquals(List.of(POTATO), note.items().stream().map(i -> i.vegetableId()).toList());
	}

	@Test
	void noExtraIsAddedUnlessTheOwnerAsks() {
		LocalDate eve = LocalDate.of(2027, 7, 13);
		SalesHistory none = new SalesHistory(new TreeMap<>(), eve.minusDays(1));
		Plan plan = new Plan(none, CALENDAR, eve.minusDays(1), eve, 1, 0, List.of(veg(POTATO, "Potato (Batata)")));
		assertEquals(10, kg(plan.expected(POTATO, BigDecimal.TEN)), 0.001);
	}

	@Test
	void aComingFestivalIsShownBeforeItIsInTheList() {
		LocalDate today = LocalDate.of(2027, 7, 6);
		SalesHistory none = new SalesHistory(new TreeMap<>(), today);
		Plan plan = new Plan(none, CALENDAR, today, today.plusDays(1), 1, 50, List.of(veg(POTATO, "Potato")));
		assertEquals(1, plan.festivals().size());
		assertFalse(plan.festivals().get(0).inList());
		assertEquals(10, kg(plan.expected(POTATO, BigDecimal.TEN)), 0.001);
	}

	@Test
	void afterThreeFastingDaysTheShopsOwnSalesDecide() {
		LocalDate today = LocalDate.of(2027, 7, 13);
		// Potato sells double on every fasting day and the day before it.
		SalesHistory h = history(today, 60, POTATO, d -> CALENDAR.all().stream()
				.anyMatch(f -> f.kind().equals("FAST") && f.buysOn(d)) ? 20 : 10);
		assertTrue(FestivalEffect.learned(h, CALENDAR.all(), "FAST", POTATO).isPresent());
		Plan plan = new Plan(h, CALENDAR, today.minusDays(1), today, 1, 0, List.of(veg(POTATO, "Potato")));
		double expected = kg(plan.expected(POTATO, BigDecimal.TEN));
		assertTrue(expected > 13 && expected < 20, "between usual and double: " + expected);
		assertEquals(1, plan.festivals().get(0).learnedItems());
		// The owner's percent no longer matters for this vegetable.
		Plan extra = new Plan(h, CALENDAR, today.minusDays(1), today, 1, 200, List.of(veg(POTATO, "Potato")));
		assertEquals(expected, kg(extra.expected(POTATO, BigDecimal.TEN)), 0.001);
	}

	@Test
	void theFestivalFileIsCompleteAndInThreeLanguages() {
		assertEquals(25, CALENDAR.all().stream().filter(f -> f.key().startsWith("ekadashi-")).count());
		for (Festival f : CALENDAR.all()) {
			for (String lang : List.of("en", "mr", "hi")) assertNotNull(f.name().get(lang), f.key());
			assertFalse(f.to().isBefore(f.from()), f.key());
			assertFalse(CALENDAR.vegetables(f.kind()).isEmpty(), f.key());
		}
		assertEquals(CALENDAR.all().size(), CALENDAR.all().stream().map(Festival::key).distinct().count());
		assertTrue(CALENDAR.usuallyBought("FAST", "Sweet Potato (Ratale)"));
		assertTrue(CALENDAR.usuallyBought("FEAST", "Fresh Coriander"));
		assertFalse(CALENDAR.usuallyBought("FAST", "Onion (Kanda)"));
	}
}
