package com.tazatokri.shop;

import java.math.BigDecimal;

import org.springframework.stereotype.Service;

import com.tazatokri.catalog.UnitType;

/** The owner's limits, as the rest of the app asks for them. */
@Service
public class ShopRulesService {

	private final ShopRulesRepository rules;

	public ShopRulesService(ShopRulesRepository rules) {
		this.rules = rules;
	}

	public ShopRules current() {
		return rules.findById(ShopRules.SINGLETON_ID).orElseGet(ShopRules::new);
	}

	/** Read once per request, then asked for each vegetable. */
	public CounterReserve counterReserve() {
		ShopRules r = current();
		return new CounterReserve(r.getKeepKg(), r.getKeepBunch(), r.getKeepPiece());
	}

	public record CounterReserve(BigDecimal kg, BigDecimal bunch, BigDecimal piece) {

		public static final CounterReserve NONE = new CounterReserve(BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO);

		public BigDecimal of(UnitType unit) {
			return switch (unit) {
				case KG -> kg;
				case BUNCH -> bunch;
				case PIECE -> piece;
			};
		}

		/** What may be sold online: the stock without the part kept for the counter, never below zero. */
		public BigDecimal online(UnitType unit, BigDecimal stock) {
			BigDecimal keep = of(unit);
			return keep.signum() == 0 ? stock : stock.subtract(keep).max(BigDecimal.ZERO);
		}
	}
}
