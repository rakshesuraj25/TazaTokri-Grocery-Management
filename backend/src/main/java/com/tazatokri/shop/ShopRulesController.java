package com.tazatokri.shop;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.Map;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.tazatokri.catalog.CatalogCache;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;

@RestController
@RequestMapping("/api/owner/shop-rules")
@PreAuthorize("hasRole('OWNER')")
public class ShopRulesController {

	public record ShopRulesDto(
			@NotNull @DecimalMin("0") @DecimalMax("999") @Digits(integer = 3, fraction = 3) BigDecimal keepKg,
			@NotNull @DecimalMin("0") @DecimalMax("999") @Digits(integer = 3, fraction = 3) BigDecimal keepBunch,
			@NotNull @DecimalMin("0") @DecimalMax("999") @Digits(integer = 3, fraction = 3) BigDecimal keepPiece,
			boolean useRealWastage,
			@DecimalMin("0") @DecimalMax("99999") @Digits(integer = 5, fraction = 2) BigDecimal firstCashLimit) {

		static ShopRulesDto from(ShopRules r) {
			return new ShopRulesDto(r.getKeepKg(), r.getKeepBunch(), r.getKeepPiece(), r.isUseRealWastage(),
					r.getFirstCashLimit());
		}
	}

	private final ShopRulesService service;
	private final ShopRulesRepository rules;
	private final Clock clock;

	public ShopRulesController(ShopRulesService service, ShopRulesRepository rules, Clock clock) {
		this.service = service;
		this.rules = rules;
		this.clock = clock;
	}

	/** The kg kept for the counter change what customers see. Optional for tests. */
	private CatalogCache catalogCache;

	@Autowired(required = false)
	public void setCatalogCache(CatalogCache catalogCache) {
		this.catalogCache = catalogCache;
	}

	/** Optional, so tests without it need no history. */
	private SettingHistoryService history;

	@Autowired(required = false)
	public void setHistory(SettingHistoryService history) {
		this.history = history;
	}

	/** The limits as the history names them. */
	private static Map<String, Object> named(ShopRules r) {
		Map<String, Object> all = new LinkedHashMap<>();
		all.put("keepKg", r.getKeepKg());
		all.put("keepBunch", r.getKeepBunch());
		all.put("keepPiece", r.getKeepPiece());
		all.put("useRealWastage", r.isUseRealWastage());
		all.put("firstCashLimit", r.getFirstCashLimit());
		return all;
	}

	@GetMapping
	public ShopRulesDto get() {
		return ShopRulesDto.from(service.current());
	}

	@PutMapping
	public ShopRulesDto save(@Valid @RequestBody ShopRulesDto body) {
		ShopRules r = service.current();
		Map<String, Object> before = named(r);
		r.setKeepKg(body.keepKg());
		r.setKeepBunch(body.keepBunch());
		r.setKeepPiece(body.keepPiece());
		r.setUseRealWastage(body.useRealWastage());
		if (body.firstCashLimit() != null) r.setFirstCashLimit(body.firstCashLimit());
		r.setUpdatedAt(LocalDateTime.now(clock));
		ShopRules saved = rules.save(r);
		if (history != null) history.record(before, named(saved));
		if (catalogCache != null) catalogCache.changed();
		return ShopRulesDto.from(saved);
	}
}
