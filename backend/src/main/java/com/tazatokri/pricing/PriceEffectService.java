package com.tazatokri.pricing;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.tazatokri.catalog.Vegetable;
import com.tazatokri.catalog.VegetableRepository;
import com.tazatokri.forecast.DailySales;
import com.tazatokri.forecast.SalesHistory;
import com.tazatokri.purchase.PurchaseItemRepository;

/**
 * Phase 11.3: what happens to sales when a vegetable costs more or less. For each vegetable the days of the last
 * three months are split into its cheaper and its dearer days, and the two halves are compared. It shows what went
 * together, not a proven cause: weather or quality may have changed on the same days.
 */
@Service
public class PriceEffectService {

	public static final int LOOK_BACK_DAYS = 90;
	/** Each half needs at least this many days, or one odd day would decide. */
	public static final int NEEDED_DAYS_EACH = 10;
	/** Prices closer together than this are too alike to compare. */
	private static final double MIN_PRICE_GAP = 0.05;
	/** Smaller differences than this are called "no clear difference". */
	private static final double CLEAR = 0.10;

	public enum Better { CHEAPER, DEARER, NO_CLEAR_DIFFERENCE }

	/** One half: its usual price, what was sold on a day, and what was left after the buying cost (null = cost unknown). */
	public record Half(int days, BigDecimal price, BigDecimal soldPerDay, BigDecimal leftPerDay) {}

	public record Line(Long vegetableId, String nameEn, String nameMr, String nameHi, String unit, Half cheaper,
			Half dearer, Better better) {}

	public record Report(int lookBackDays, int neededDaysEach, int openDays, int notEnough, List<Line> lines) {}

	private final DailySales sales;
	private final VegetablePriceRepository prices;
	private final VegetableRepository vegetables;
	private final PurchaseItemRepository purchases;
	private final Clock clock;

	public PriceEffectService(DailySales sales, VegetablePriceRepository prices, VegetableRepository vegetables,
			PurchaseItemRepository purchases, Clock clock) {
		this.sales = sales;
		this.prices = prices;
		this.vegetables = vegetables;
		this.purchases = purchases;
		this.clock = clock;
	}

	@Transactional(readOnly = true)
	public Report report() {
		LocalDate today = LocalDate.now(clock);
		Map<Long, TreeMap<LocalDate, Double>> set = new HashMap<>();
		// Ordered by time, so the last price of a day wins.
		prices.allSetBefore(today.atStartOfDay()).forEach(p -> set
				.computeIfAbsent(p.getVegetableId(), k -> new TreeMap<>())
				.put(p.getSetAt().toLocalDate(), p.getPrice().doubleValue()));
		List<Vegetable> active = vegetables.findByActiveTrueOrderByNameEnAsc();
		Map<Long, Double> cost = new HashMap<>();
		if (!active.isEmpty()) {
			purchases.summarizeForVegetables(active.stream().map(Vegetable::getId).toList()).forEach(c -> {
				if (c.getTotalQty() != null && c.getTotalQty().signum() > 0 && c.getTotalCost() != null) {
					cost.put(c.getVegetableId(), c.getTotalCost().doubleValue() / c.getTotalQty().doubleValue());
				}
			});
		}
		return build(sales.history(), set, cost, active);
	}

	private record Day(double price, double sold) {}

	/** Pure calculation, so it can be tested without a database. */
	static Report build(SalesHistory h, Map<Long, TreeMap<LocalDate, Double>> prices, Map<Long, Double> cost,
			Collection<Vegetable> vegetables) {
		LocalDate from = h.today().minusDays(LOOK_BACK_DAYS);
		Map<LocalDate, Double> money = new HashMap<>();
		h.days().tailMap(from).forEach((day, sold) -> money.put(day, sold.values().stream().mapToDouble(s -> s.money()).sum()));
		List<Line> lines = new ArrayList<>();
		int notEnough = 0;
		for (Vegetable v : vegetables) {
			Line line = line(v, h, from, money, prices.get(v.getId()), cost.get(v.getId()));
			if (line == null) notEnough++;
			else lines.add(line);
		}
		lines.sort(Comparator.comparing((Line l) -> l.better() == Better.NO_CLEAR_DIFFERENCE).thenComparing(Line::nameEn));
		return new Report(LOOK_BACK_DAYS, NEEDED_DAYS_EACH, money.size(), notEnough, lines);
	}

	private static Line line(Vegetable v, SalesHistory h, LocalDate from, Map<LocalDate, Double> money,
			TreeMap<LocalDate, Double> prices, Double cost) {
		if (prices == null) return null;
		Map<LocalDate, Double> rest = new HashMap<>();
		// A day with none sold is left out: usually the vegetable was not in the shop.
		money.forEach((day, all) -> {
			SalesHistory.Sold s = h.sold(v.getId(), day);
			if (s.qty() > 0 && prices.floorEntry(day) != null) rest.put(day, all - s.money());
		});
		double usualRest = rest.values().stream().mapToDouble(x -> x).average().orElse(0);
		List<Day> days = new ArrayList<>();
		rest.forEach((day, others) -> {
			double sold = h.sold(v.getId(), day).qty();
			// On a busy day everything sells more. Taking the rest of the shop into account keeps that out.
			double busy = usualRest > 0 && others > 0 ? others / usualRest : 1;
			days.add(new Day(prices.floorEntry(day).getValue(), sold / Math.max(0.33, Math.min(3, busy))));
		});
		double middle = days.stream().mapToDouble(Day::price).average().orElse(0);
		List<Day> low = days.stream().filter(d -> d.price() < middle).toList();
		List<Day> high = days.stream().filter(d -> d.price() > middle).toList();
		if (low.size() < NEEDED_DAYS_EACH || high.size() < NEEDED_DAYS_EACH) return null;
		double lowPrice = low.stream().mapToDouble(Day::price).average().orElse(0);
		double highPrice = high.stream().mapToDouble(Day::price).average().orElse(0);
		if (highPrice < lowPrice * (1 + MIN_PRICE_GAP)) return null;
		double lowSold = low.stream().mapToDouble(Day::sold).average().orElse(0);
		double highSold = high.stream().mapToDouble(Day::sold).average().orElse(0);
		Double lowLeft = cost == null ? null : lowSold * (lowPrice - cost);
		Double highLeft = cost == null ? null : highSold * (highPrice - cost);
		// Without a buying cost the money taken in is the best we can compare.
		double a = lowLeft == null ? lowSold * lowPrice : lowLeft;
		double b = highLeft == null ? highSold * highPrice : highLeft;
		double size = Math.max(Math.abs(a), Math.abs(b));
		Better better = size == 0 || Math.abs(a - b) < CLEAR * size ? Better.NO_CLEAR_DIFFERENCE
				: a > b ? Better.CHEAPER : Better.DEARER;
		return new Line(v.getId(), v.getNameEn(), v.getNameMr(), v.getNameHi(), v.getBaseUnit().name(),
				half(low.size(), lowPrice, lowSold, lowLeft), half(high.size(), highPrice, highSold, highLeft), better);
	}

	private static Half half(int days, double price, double sold, Double left) {
		return new Half(days, round(price, 2), round(sold, 1), left == null ? null : round(left, 0));
	}

	private static BigDecimal round(double x, int places) {
		return BigDecimal.valueOf(x).setScale(places, RoundingMode.HALF_UP);
	}
}
