package com.tazatokri.inventory;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.tazatokri.catalog.Vegetable;
import com.tazatokri.catalog.VegetableRepository;
import com.tazatokri.common.BadRequestException;
import com.tazatokri.forecast.DemandForecast;
import com.tazatokri.forecast.WeekdayPattern;
import com.tazatokri.inventory.InventoryInsightsService.ProductDemandInsight;
import com.tazatokri.inventory.InventoryInsightsService.PurchaseAction;
import com.tazatokri.purchase.SupplierRateComparisonService;
import com.tazatokri.purchase.SupplierRateComparisonService.SupplierRate;
import com.tazatokri.purchase.SupplierRateComparisonService.VegetableRates;

/**
 * Read-only "what to buy tomorrow" list. Reuses the demand forecast (average daily sales) and the
 * supplier rate comparison, then groups the lines by the supplier with the cheapest recent rate.
 * It only suggests: nothing is bought until a person saves a purchase.
 */
@Service
public class BuyListService {

	/** History window used for the average daily demand (the insights service's shortest horizon). */
	private static final int DEMAND_HORIZON_DAYS = 3;
	/** How far back to look for supplier rates. */
	private static final int RATE_LOOKBACK_DAYS = 90;
	private static final BigDecimal HALF = new BigDecimal("0.5");

	public record BuyListLine(Long vegetableId, String nameEn, String nameMr, String nameHi, String unit,
			BigDecimal currentStock, BigDecimal avgDailyDemand, BigDecimal suggestedQty, BigDecimal rate,
			LocalDate rateDate, BigDecimal estimatedCost, boolean urgent, BigDecimal expectedDemand, boolean festival) {}

	public record SupplierGroup(Long supplierId, String supplierName, List<BuyListLine> lines,
			BigDecimal estimatedTotal) {}

	/**
	 * {@code forecast} says if weekdays are used and how close the guesses were; {@code festivals} are the coming ones
	 * and {@code festivalDatesUntil} is the last date in our festival calendar.
	 */
	public record BuyList(LocalDate forDate, int coverDays, int itemCount, BigDecimal estimatedTotal,
			int noHistoryCount, List<SupplierGroup> groups, int festivalExtra, WeekdayPattern.Check forecast,
			List<DemandForecast.FestivalNote> festivals, LocalDate festivalDatesUntil) {}

	/** How much is needed for the bought days, before taking off the stock. */
	public interface Need {
		BigDecimal expected(ProductDemandInsight product);

		default boolean festival(Long vegetableId) {
			return false;
		}
	}

	private final InventoryInsightsService insights;
	private final SupplierRateComparisonService rates;
	private final VegetableRepository vegetables;
	private final DemandForecast forecast;
	private final Clock clock;

	public BuyListService(InventoryInsightsService insights, SupplierRateComparisonService rates,
			VegetableRepository vegetables, DemandForecast forecast, Clock clock) {
		this.insights = insights;
		this.rates = rates;
		this.vegetables = vegetables;
		this.forecast = forecast;
		this.clock = clock;
	}

	@Transactional(readOnly = true)
	public BuyList tomorrow(int coverDays) {
		return tomorrow(coverDays, 0);
	}

	/** {@code festivalExtra}: percent more for festival vegetables the shop has no own experience with yet. */
	@Transactional(readOnly = true)
	public BuyList tomorrow(int coverDays, int festivalExtra) {
		if (coverDays < 1 || coverDays > 3) {
			throw new BadRequestException("Choose between 1 and 3 days");
		}
		if (festivalExtra < 0 || festivalExtra > 200) {
			throw new BadRequestException("Choose between 0 and 200 percent extra");
		}
		List<ProductDemandInsight> products = insights.getDashboard(DEMAND_HORIZON_DAYS).products();
		List<VegetableRates> supplierRates = rates.compare(RATE_LOOKBACK_DAYS);
		Map<Long, Vegetable> names = new HashMap<>();
		for (Vegetable v : vegetables.findAllById(products.stream().map(ProductDemandInsight::vegetableId).toList())) {
			names.put(v.getId(), v);
		}
		LocalDate forDate = LocalDate.now(clock).plusDays(1);
		DemandForecast.Plan plan = forecast.plan(forDate, coverDays, festivalExtra, names.values());
		BuyList list = build(products, supplierRates, names, coverDays, forDate, new Need() {
			@Override
			public BigDecimal expected(ProductDemandInsight p) {
				return plan.expected(p.vegetableId(), p.avgDailyDemand());
			}

			@Override
			public boolean festival(Long vegetableId) {
				return plan.forFestival(vegetableId);
			}
		});
		return new BuyList(list.forDate(), coverDays, list.itemCount(), list.estimatedTotal(), list.noHistoryCount(),
				list.groups(), festivalExtra, plan.check(), plan.festivals(), plan.festivalDatesUntil());
	}

	/** The average day for every day: what the list used before there was a forecast. */
	public static BuyList build(List<ProductDemandInsight> products, List<VegetableRates> supplierRates,
			Map<Long, Vegetable> names, int coverDays, LocalDate forDate) {
		return build(products, supplierRates, names, coverDays, forDate,
				p -> p.avgDailyDemand().multiply(BigDecimal.valueOf(coverDays)));
	}

	/** Pure calculation, kept static so it can be tested without a database. */
	public static BuyList build(List<ProductDemandInsight> products, List<VegetableRates> supplierRates,
			Map<Long, Vegetable> names, int coverDays, LocalDate forDate, Need need) {
		Map<Long, SupplierRate> cheapest = new HashMap<>();
		for (VegetableRates vr : supplierRates) {
			vr.suppliers().stream().min(Comparator.comparing(SupplierRate::lastRate))
					.ifPresent(r -> cheapest.put(vr.vegetableId(), r));
		}

		// supplierId -> lines; null key = no recent supplier
		Map<Long, List<BuyListLine>> bySupplier = new LinkedHashMap<>();
		Map<Long, String> supplierNames = new HashMap<>();
		int noHistory = 0;
		for (ProductDemandInsight p : products) {
			if (p.purchaseAction() == PurchaseAction.NO_DATA) {
				noHistory++;
				continue;
			}
			BigDecimal expected = need.expected(p);
			BigDecimal qty = roundUp(expected.subtract(p.currentStock()), p.unit());
			if (qty.signum() <= 0) {
				continue;
			}
			SupplierRate r = cheapest.get(p.vegetableId());
			BigDecimal cost = r != null ? qty.multiply(r.lastRate()).setScale(2, RoundingMode.HALF_UP) : null;
			Vegetable v = names.get(p.vegetableId());
			BuyListLine line = new BuyListLine(p.vegetableId(), p.name(), v != null ? v.getNameMr() : null,
					v != null ? v.getNameHi() : null, p.unit(), p.currentStock(), p.avgDailyDemand(), qty,
					r != null ? r.lastRate() : null, r != null ? r.lastDate() : null, cost,
					p.purchaseAction() == PurchaseAction.BUY_TODAY, expected, need.festival(p.vegetableId()));
			Long key = r != null ? r.supplierId() : null;
			if (r != null) {
				supplierNames.put(key, r.supplierName());
			}
			bySupplier.computeIfAbsent(key, k -> new ArrayList<>()).add(line);
		}

		List<SupplierGroup> groups = new ArrayList<>();
		BigDecimal total = BigDecimal.ZERO;
		int count = 0;
		for (Map.Entry<Long, List<BuyListLine>> e : bySupplier.entrySet()) {
			List<BuyListLine> lines = new ArrayList<>(e.getValue());
			lines.sort(Comparator.comparing(BuyListLine::urgent).reversed().thenComparing(BuyListLine::nameEn));
			BigDecimal groupTotal = lines.stream().map(BuyListLine::estimatedCost)
					.filter(c -> c != null).reduce(BigDecimal.ZERO, BigDecimal::add).setScale(2, RoundingMode.HALF_UP);
			groups.add(new SupplierGroup(e.getKey(), e.getKey() != null ? supplierNames.get(e.getKey()) : null,
					lines, groupTotal));
			total = total.add(groupTotal);
			count += lines.size();
		}
		// suppliers by spend (largest first); the "no recent supplier" group last
		groups.sort(Comparator.comparing((SupplierGroup g) -> g.supplierId() == null)
				.thenComparing(SupplierGroup::estimatedTotal, Comparator.reverseOrder()));
		return new BuyList(forDate, coverDays, count, total.setScale(2, RoundingMode.HALF_UP), noHistory, groups, 0,
				null, List.of(), null);
	}

	/** Kilos round up to the next half kilo; bunches and pieces to the next whole one. */
	static BigDecimal roundUp(BigDecimal need, String unit) {
		if (need == null || need.signum() <= 0) {
			return BigDecimal.ZERO;
		}
		if ("KG".equals(unit)) {
			return need.divide(HALF, 0, RoundingMode.CEILING).multiply(HALF).setScale(1, RoundingMode.UNNECESSARY);
		}
		return need.setScale(0, RoundingMode.CEILING);
	}
}
