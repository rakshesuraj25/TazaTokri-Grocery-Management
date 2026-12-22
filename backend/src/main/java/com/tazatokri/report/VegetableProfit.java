package com.tazatokri.report;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

import com.tazatokri.catalog.UnitType;
import com.tazatokri.catalog.Vegetable;

/**
 * Profit and wastage for each vegetable over a period. Pure calculation: the report service passes
 * in what was sold, what was thrown away and the average buying cost, so this can be tested alone.
 * Costs are estimates (average landed cost of past purchases), like the rest of the profit report.
 */
public final class VegetableProfit {

	private static final BigDecimal HUNDRED = BigDecimal.valueOf(100);

	private VegetableProfit() {
	}

	public record Line(
			Long vegetableId,
			String nameEn,
			String nameMr,
			String nameHi,
			UnitType baseUnit,
			BigDecimal qtySold,
			BigDecimal revenue,
			/** null when this vegetable has never been bought through a purchase entry */
			BigDecimal unitCost,
			BigDecimal estimatedCost,
			BigDecimal grossProfit,
			BigDecimal marginPercent,
			BigDecimal wastageQty,
			BigDecimal wastageCost,
			/** share of what left the shelf that was thrown away: wasted / (sold + wasted) */
			BigDecimal wastagePercent,
			/** gross profit minus wastage cost */
			BigDecimal netProfit,
			boolean lossMaking) {
	}

	public static List<Line> build(Map<Long, Vegetable> vegetables, Map<Long, BigDecimal> qtySold,
			Map<Long, BigDecimal> revenue, Map<Long, BigDecimal> wastageQty, Map<Long, BigDecimal> unitCost) {
		Set<Long> ids = new HashSet<>(qtySold.keySet());
		ids.addAll(revenue.keySet());
		wastageQty.forEach((id, q) -> {
			if (q != null && q.signum() > 0) {
				ids.add(id);
			}
		});

		List<Line> lines = new ArrayList<>();
		for (Long id : ids) {
			Vegetable v = vegetables.get(id);
			if (v == null) {
				continue;
			}
			BigDecimal sold = nz(qtySold.get(id));
			BigDecimal rev = nz(revenue.get(id)).setScale(2, RoundingMode.HALF_UP);
			BigDecimal wasted = nz(wastageQty.get(id)).max(BigDecimal.ZERO);
			BigDecimal cost = unitCost.get(id);

			BigDecimal leftShelf = sold.add(wasted);
			BigDecimal wastagePct = leftShelf.signum() > 0
					? wasted.multiply(HUNDRED).divide(leftShelf, 1, RoundingMode.HALF_UP)
					: BigDecimal.ZERO.setScale(1);

			BigDecimal estCost = null, gross = null, margin = null, wasteCost = null, net = null;
			if (cost != null) {
				estCost = sold.multiply(cost).setScale(2, RoundingMode.HALF_UP);
				gross = rev.subtract(estCost);
				margin = rev.signum() > 0 ? gross.multiply(HUNDRED).divide(rev, 1, RoundingMode.HALF_UP) : null;
				wasteCost = wasted.multiply(cost).setScale(2, RoundingMode.HALF_UP);
				net = gross.subtract(wasteCost);
			}
			lines.add(new Line(id, v.getNameEn(), v.getNameMr(), v.getNameHi(), v.getBaseUnit(), sold, rev, cost == null
					? null : cost.setScale(2, RoundingMode.HALF_UP), estCost, gross, margin, wasted, wasteCost, wastagePct,
					net, net != null && net.signum() < 0));
		}
		// money-losing first (worst first), then the rest by sales; uncosted items last
		lines.sort(Comparator.comparing((Line l) -> l.netProfit() == null)
				.thenComparing((Line l) -> !l.lossMaking())
				.thenComparing(l -> l.lossMaking() ? l.netProfit() : l.revenue().negate()));
		return lines;
	}

	private static BigDecimal nz(BigDecimal v) {
		return v != null ? v : BigDecimal.ZERO;
	}
}
