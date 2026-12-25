package com.tazatokri.pricing;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.Map;

import org.springframework.stereotype.Component;

import com.tazatokri.inventory.StockMovementRepository;
import com.tazatokri.shop.ShopRulesService;

/**
 * How much of each vegetable we really threw away: wasted ÷ bought in the last 30 days.
 * Used for prices only when the owner switches it on; before that it is only shown.
 */
@Component
public class RealWastage {

	private static final int DAYS = 30;
	/** Fewer purchases than this say more about luck than about the vegetable. */
	private static final int MIN_PURCHASES = 3;
	/** One spoiled load must not make the price jump. */
	private static final BigDecimal MOST = BigDecimal.valueOf(30);

	private final StockMovementRepository movements;
	private final ShopRulesService rules;
	private final Clock clock;

	public RealWastage(StockMovementRepository movements, ShopRulesService rules, Clock clock) {
		this.movements = movements;
		this.rules = rules;
		this.clock = clock;
	}

	public boolean usedForPrices() {
		return rules.current().isUseRealWastage();
	}

	/** Percent for each vegetable with enough purchases; the others are missing from the map. */
	public Map<Long, BigDecimal> percentById() {
		Map<Long, BigDecimal> out = new HashMap<>();
		movements.boughtAndWastedSince(LocalDateTime.now(clock).minusDays(DAYS)).forEach(r -> {
			if (r.getPurchases() < MIN_PURCHASES || r.getBought() == null || r.getBought().signum() <= 0) return;
			BigDecimal wasted = r.getWasted() == null ? BigDecimal.ZERO : r.getWasted().abs();
			out.put(r.getVegetableId(), wasted.multiply(BigDecimal.valueOf(100))
					.divide(r.getBought(), 1, RoundingMode.HALF_UP).min(MOST));
		});
		return out;
	}
}
