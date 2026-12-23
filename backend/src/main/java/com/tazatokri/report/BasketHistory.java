package com.tazatokri.report;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import com.tazatokri.order.CustomerOrder;
import com.tazatokri.order.CustomerOrderRepository;
import com.tazatokri.order.OrderStatus;
import com.tazatokri.sales.Sale;
import com.tazatokri.sales.SaleRepository;
import com.tazatokri.sales.SaleStatus;

/**
 * Phase 5.3/5.5: what was bought together, and when. One basket per packed or delivered online order and per
 * completed counter bill, for the last {@link #WINDOW_DAYS} days. Vegetable ids and the day only, never who
 * bought. Read from the database at most once every {@link #CACHE_MINUTES} minutes.
 */
@Component
public class BasketHistory {

	public static final int WINDOW_DAYS = 90;
	static final long CACHE_MINUTES = 30;

	private static final Set<OrderStatus> BOUGHT = Set.of(OrderStatus.PACKED, OrderStatus.OUT_FOR_DELIVERY,
			OrderStatus.DELIVERED);

	public record Basket(LocalDate day, Set<Long> vegetableIds) {}

	private final CustomerOrderRepository orders;
	private final SaleRepository sales;
	private final Clock clock;

	private volatile List<Basket> cached = List.of();
	private volatile Instant cachedAt = Instant.EPOCH;

	public BasketHistory(CustomerOrderRepository orders, SaleRepository sales, Clock clock) {
		this.orders = orders;
		this.sales = sales;
		this.clock = clock;
	}

	@Transactional(readOnly = true)
	public List<Basket> recent() {
		Instant now = clock.instant();
		if (now.isBefore(cachedAt.plusSeconds(CACHE_MINUTES * 60))) return cached;
		LocalDate today = LocalDate.now(clock);
		var from = today.minusDays(WINDOW_DAYS - 1L).atStartOfDay();
		var to = today.plusDays(1).atStartOfDay();
		List<Basket> fresh = new ArrayList<>();
		for (CustomerOrder o : orders.findAllCreatedBetween(from, to)) {
			if (!BOUGHT.contains(o.getStatus())) continue;
			fresh.add(new Basket(o.getCreatedAt().toLocalDate(),
					o.getItems().stream().map(i -> i.getVegetable().getId()).collect(Collectors.toSet())));
		}
		for (Sale s : sales.findByCreatedAtGreaterThanEqualAndCreatedAtLessThanOrderByIdDesc(from, to)) {
			if (s.getStatus() != SaleStatus.COMPLETED) continue;
			fresh.add(new Basket(s.getCreatedAt().toLocalDate(),
					s.getItems().stream().map(i -> i.getVegetable().getId()).collect(Collectors.toSet())));
		}
		cached = List.copyOf(fresh);
		cachedAt = now;
		return cached;
	}
}
