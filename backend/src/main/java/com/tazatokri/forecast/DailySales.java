package com.tazatokri.forecast;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.Map;
import java.util.TreeMap;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import com.tazatokri.forecast.SalesHistory.Sold;
import com.tazatokri.order.CustomerOrderRepository;
import com.tazatokri.sales.SaleItemRepository;

/**
 * Counter bills and online orders added up per vegetable and day, for the last {@link #WINDOW_DAYS} days.
 * No customer data. Read from the database at most once every {@link #CACHE_MINUTES} minutes.
 */
@Component
public class DailySales {

	public static final int WINDOW_DAYS = 180;
	static final long CACHE_MINUTES = 30;

	private final SaleItemRepository counter;
	private final CustomerOrderRepository online;
	private final Clock clock;

	private volatile SalesHistory cached;
	private volatile Instant cachedAt = Instant.EPOCH;

	public DailySales(SaleItemRepository counter, CustomerOrderRepository online, Clock clock) {
		this.counter = counter;
		this.online = online;
		this.clock = clock;
	}

	@Transactional(readOnly = true)
	public SalesHistory history() {
		Instant now = clock.instant();
		LocalDate today = LocalDate.now(clock);
		SalesHistory kept = cached;
		if (kept != null && kept.today().equals(today) && now.isBefore(cachedAt.plusSeconds(CACHE_MINUTES * 60))) {
			return kept;
		}
		var from = today.minusDays(WINDOW_DAYS).atStartOfDay();
		var to = today.atStartOfDay();
		TreeMap<LocalDate, Map<Long, Sold>> days = new TreeMap<>();
		counter.soldPerDay(from, to).forEach(r -> add(days, r.getDay(), r.getVegetableId(), r.getQty(), r.getMoney()));
		online.soldPerDay(from, to).forEach(r -> add(days, r.getDay(), r.getVegetableId(), r.getQty(), r.getMoney()));
		SalesHistory fresh = new SalesHistory(days, today);
		cached = fresh;
		cachedAt = now;
		return fresh;
	}

	private static void add(Map<LocalDate, Map<Long, Sold>> days, LocalDate day, Long id, BigDecimal qty, BigDecimal money) {
		if (day == null || id == null || qty == null || qty.signum() <= 0) return;
		days.computeIfAbsent(day, d -> new HashMap<>()).merge(id,
				new Sold(qty.doubleValue(), money == null ? 0 : money.doubleValue()),
				(a, b) -> new Sold(a.qty() + b.qty(), a.money() + b.money()));
	}
}
