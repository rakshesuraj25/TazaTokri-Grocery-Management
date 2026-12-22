package com.tazatokri.report;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;
import java.util.Optional;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.tazatokri.catalog.UnitType;
import com.tazatokri.sales.SaleRepository;
import com.tazatokri.sales.SaleStatus;

/**
 * Owner's end-of-day summary and warnings (Phase 4.3). Returns numbers and warning codes only; the
 * screen turns them into sentences in English, Marathi or Hindi from fixed templates. No AI.
 * Reuses the business report, so its figures match the other report screens.
 */
@Service
public class DaySummaryService {

	/** A cash difference at closing of this many rupees or more (either way) is worth a look. */
	public static final BigDecimal CASH_DIFFERENCE_LIMIT = BigDecimal.valueOf(100);
	/** This many cancelled counter bills in one day is unusual. */
	public static final long CANCELLED_BILLS_LIMIT = 3;
	private static final BigDecimal HUNDRED = BigDecimal.valueOf(100);

	public enum WarningCode { CASH_DIFFERENCE, CANCELLED_BILLS, BELOW_COST, NEGATIVE_STOCK }

	public record Item(Long vegetableId, String nameEn, String nameMr, String nameHi, UnitType unit,
			BigDecimal qty, BigDecimal amount) {}

	public record Warning(WarningCode code, BigDecimal amount, Long count, LocalDate date, List<Item> items) {}

	public record DaySummary(LocalDate date, BigDecimal sales, BigDecimal yesterdaySales, BigDecimal changePercent,
			long counterBills, long onlineOrders, Item topSeller, Item mostWasted, BigDecimal wastageCost,
			BigDecimal profitAfterWastage, List<Warning> warnings) {}

	private final ReportService reports;
	private final SaleRepository sales;
	private final CashClosingRepository closings;
	private final Clock clock;

	public DaySummaryService(ReportService reports, SaleRepository sales, CashClosingRepository closings,
			Clock clock) {
		this.reports = reports;
		this.sales = sales;
		this.closings = closings;
		this.clock = clock;
	}

	@Transactional(readOnly = true)
	public DaySummary today() {
		LocalDate today = LocalDate.now(clock);
		LocalDate yesterday = today.minusDays(1);
		BusinessIntelligenceReport day = reports.intelligence(today, today);
		BigDecimal yesterdaySales = reports.intelligence(yesterday, yesterday).salesPerformance().periodTotalRevenue();

		long cancelled = sales.findByCreatedAtGreaterThanEqualAndCreatedAtLessThanOrderByIdDesc(
				today.atStartOfDay(), today.plusDays(1).atStartOfDay()).stream()
				.filter(s -> s.getStatus() == SaleStatus.CANCELLED).count();

		List<Item> negativeStock = day.inventoryValuation().items().stream()
				.filter(v -> v.currentStock() != null && v.currentStock().signum() < 0)
				.map(v -> new Item(v.vegetableId(), v.nameEn(), v.nameMr(), v.nameHi(), v.baseUnit(), v.currentStock(), null))
				.toList();

		// today's closing if done, otherwise yesterday's
		Optional<CashClosing> closing = closings.findByClosingDate(today).or(() -> closings.findByClosingDate(yesterday));

		var perf = day.salesPerformance();
		return build(today, perf.periodTotalRevenue(), yesterdaySales, perf.counterSalesCount(), perf.onlineOrdersCount(),
				day.vegetableProfit(), negativeStock, cancelled,
				closing.map(CashClosing::getClosingDate).orElse(null),
				closing.map(CashClosing::getDifference).orElse(null));
	}

	/** Pure calculation, kept static so it can be tested without a database. */
	public static DaySummary build(LocalDate date, BigDecimal sales, BigDecimal yesterdaySales, long counterBills,
			long onlineOrders, List<VegetableProfit.Line> vegLines, List<Item> negativeStock, long cancelledBills,
			LocalDate closingDate, BigDecimal closingDifference) {
		BigDecimal salesNow = nz(sales).setScale(2, RoundingMode.HALF_UP);
		BigDecimal before = nz(yesterdaySales).setScale(2, RoundingMode.HALF_UP);
		BigDecimal change = before.signum() > 0
				? salesNow.subtract(before).multiply(HUNDRED).divide(before, 0, RoundingMode.HALF_UP)
				: null;

		Item topSeller = vegLines.stream().filter(l -> l.revenue().signum() > 0)
				.max(Comparator.comparing(VegetableProfit.Line::revenue))
				.map(l -> item(l, l.qtySold(), l.revenue())).orElse(null);

		Item mostWasted = vegLines.stream().filter(l -> l.wastageQty().signum() > 0)
				.max(Comparator.comparing((VegetableProfit.Line l) -> nz(l.wastageCost()))
						.thenComparing(VegetableProfit.Line::wastageQty))
				.map(l -> item(l, l.wastageQty(), l.wastageCost())).orElse(null);

		BigDecimal wastageCost = vegLines.stream().map(VegetableProfit.Line::wastageCost).filter(Objects::nonNull)
				.reduce(BigDecimal.ZERO, BigDecimal::add).setScale(2, RoundingMode.HALF_UP);
		BigDecimal profit = vegLines.stream().map(VegetableProfit.Line::netProfit).filter(Objects::nonNull)
				.reduce(BigDecimal.ZERO, BigDecimal::add).setScale(2, RoundingMode.HALF_UP);

		List<Warning> warnings = new ArrayList<>();
		if (closingDifference != null && closingDifference.abs().compareTo(CASH_DIFFERENCE_LIMIT) >= 0) {
			warnings.add(new Warning(WarningCode.CASH_DIFFERENCE, closingDifference.setScale(2, RoundingMode.HALF_UP),
					null, closingDate, List.of()));
		}
		if (cancelledBills >= CANCELLED_BILLS_LIMIT) {
			warnings.add(new Warning(WarningCode.CANCELLED_BILLS, null, cancelledBills, date, List.of()));
		}
		List<Item> belowCost = vegLines.stream()
				.filter(l -> l.qtySold().signum() > 0 && l.grossProfit() != null && l.grossProfit().signum() < 0)
				.sorted(Comparator.comparing(VegetableProfit.Line::grossProfit))
				.map(l -> item(l, l.qtySold(), l.grossProfit())).toList();
		if (!belowCost.isEmpty()) {
			warnings.add(new Warning(WarningCode.BELOW_COST, null, (long) belowCost.size(), date, belowCost));
		}
		if (!negativeStock.isEmpty()) {
			warnings.add(new Warning(WarningCode.NEGATIVE_STOCK, null, (long) negativeStock.size(), date, negativeStock));
		}

		return new DaySummary(date, salesNow, before, change, counterBills, onlineOrders, topSeller, mostWasted,
				wastageCost, profit, warnings);
	}

	private static Item item(VegetableProfit.Line l, BigDecimal qty, BigDecimal amount) {
		return new Item(l.vegetableId(), l.nameEn(), l.nameMr(), l.nameHi(), l.baseUnit(), qty, amount);
	}

	private static BigDecimal nz(BigDecimal v) {
		return v != null ? v : BigDecimal.ZERO;
	}
}
