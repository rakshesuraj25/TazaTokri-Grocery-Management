package com.tazatokri.report;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.tazatokri.catalog.UnitType;
import com.tazatokri.catalog.Vegetable;
import com.tazatokri.catalog.VegetableRepository;
import com.tazatokri.order.CustomerOrder;
import com.tazatokri.order.CustomerOrderRepository;
import com.tazatokri.order.OrderStatus;
import com.tazatokri.sales.Sale;
import com.tazatokri.sales.SaleRepository;
import com.tazatokri.sales.SaleStatus;

/**
 * Phase 5.3: which vegetables are bought together, from packed or delivered online orders and completed
 * counter bills of the last {@link #WINDOW_DAYS} days. Uses vegetable ids and counts only, never who
 * bought. No AI. Baskets are read at most once every {@link #CACHE_MINUTES} minutes.
 */
@Service
public class BoughtTogetherService {

	public static final int WINDOW_DAYS = 90;
	/** A pair must appear in at least this many baskets before it is shown, so one person's habit is never exposed. */
	public static final int MIN_TOGETHER = 3;
	public static final int MAX_SUGGESTIONS = 4;
	public static final int MAX_PAIRS = 15;
	static final long CACHE_MINUTES = 30;

	private static final Set<OrderStatus> BOUGHT = Set.of(OrderStatus.PACKED, OrderStatus.OUT_FOR_DELIVERY,
			OrderStatus.DELIVERED);

	public record Pair(Long firstId, String firstEn, String firstMr, String firstHi, UnitType firstUnit,
			Long secondId, String secondEn, String secondMr, String secondHi, UnitType secondUnit, long together) {}

	public record PairsReport(int windowDays, int basketsCounted, List<Pair> pairs) {}

	private final CustomerOrderRepository orders;
	private final SaleRepository sales;
	private final VegetableRepository vegetables;
	private final Clock clock;

	private volatile List<Set<Long>> cached = List.of();
	private volatile Instant cachedAt = Instant.EPOCH;

	public BoughtTogetherService(CustomerOrderRepository orders, SaleRepository sales, VegetableRepository vegetables,
			Clock clock) {
		this.orders = orders;
		this.sales = sales;
		this.vegetables = vegetables;
		this.clock = clock;
	}

	/** Up to 4 vegetables, on sale now, most often bought with the given ones (customer basket). */
	@Transactional(readOnly = true)
	public List<Long> suggestFor(Collection<Long> inBasket) {
		if (inBasket == null || inBasket.isEmpty()) return List.of();
		Set<Long> onSale = vegetables.findByActiveTrueOrderByNameEnAsc().stream()
				.filter(Vegetable::isAvailable).map(Vegetable::getId).collect(Collectors.toSet());
		return suggest(baskets(), new LinkedHashSet<>(inBasket), onSale, MAX_SUGGESTIONS);
	}

	/** Owner: the pairs bought together most often (combo ideas). */
	@Transactional(readOnly = true)
	public PairsReport topPairs() {
		List<Set<Long>> baskets = baskets();
		Map<Long, Vegetable> byId = vegetables.findByActiveTrueOrderByNameEnAsc().stream()
				.collect(Collectors.toMap(Vegetable::getId, Function.identity()));
		List<Pair> pairs = new ArrayList<>();
		for (Map.Entry<List<Long>, Long> e : rankPairs(baskets, MAX_PAIRS * 2)) {
			Vegetable a = byId.get(e.getKey().get(0));
			Vegetable b = byId.get(e.getKey().get(1));
			if (a == null || b == null) continue; // removed from the shop
			pairs.add(new Pair(a.getId(), a.getNameEn(), a.getNameMr(), a.getNameHi(), a.getBaseUnit(),
					b.getId(), b.getNameEn(), b.getNameMr(), b.getNameHi(), b.getBaseUnit(), e.getValue()));
			if (pairs.size() == MAX_PAIRS) break;
		}
		return new PairsReport(WINDOW_DAYS, baskets.size(), pairs);
	}

	private List<Set<Long>> baskets() {
		Instant now = clock.instant();
		if (now.isBefore(cachedAt.plusSeconds(CACHE_MINUTES * 60))) return cached;
		LocalDate today = LocalDate.now(clock);
		var from = today.minusDays(WINDOW_DAYS - 1L).atStartOfDay();
		var to = today.plusDays(1).atStartOfDay();
		List<Set<Long>> fresh = new ArrayList<>();
		for (CustomerOrder o : orders.findAllCreatedBetween(from, to)) {
			if (!BOUGHT.contains(o.getStatus())) continue;
			fresh.add(o.getItems().stream().map(i -> i.getVegetable().getId()).collect(Collectors.toSet()));
		}
		for (Sale s : sales.findByCreatedAtGreaterThanEqualAndCreatedAtLessThanOrderByIdDesc(from, to)) {
			if (s.getStatus() != SaleStatus.COMPLETED) continue;
			fresh.add(s.getItems().stream().map(i -> i.getVegetable().getId()).collect(Collectors.toSet()));
		}
		cached = List.copyOf(fresh);
		cachedAt = now;
		return cached;
	}

	/** Pure: score each allowed item by how often it shares a basket with the given ones. */
	public static List<Long> suggest(List<Set<Long>> baskets, Set<Long> inBasket, Set<Long> allowed, int limit) {
		Map<List<Long>, Long> pairCounts = countPairs(baskets);
		Map<Long, Long> score = new HashMap<>();
		for (Map.Entry<List<Long>, Long> e : pairCounts.entrySet()) {
			if (e.getValue() < MIN_TOGETHER) continue;
			Long a = e.getKey().get(0);
			Long b = e.getKey().get(1);
			if (inBasket.contains(a) && !inBasket.contains(b) && allowed.contains(b)) score.merge(b, e.getValue(), Long::sum);
			if (inBasket.contains(b) && !inBasket.contains(a) && allowed.contains(a)) score.merge(a, e.getValue(), Long::sum);
		}
		return score.entrySet().stream()
				.sorted(Map.Entry.<Long, Long>comparingByValue().reversed().thenComparing(Map.Entry.comparingByKey()))
				.limit(limit).map(Map.Entry::getKey).toList();
	}

	/** Pure: pairs seen at least {@link #MIN_TOGETHER} times, most frequent first. Keys are [smaller id, larger id]. */
	public static List<Map.Entry<List<Long>, Long>> rankPairs(List<Set<Long>> baskets, int limit) {
		return countPairs(baskets).entrySet().stream()
				.filter(e -> e.getValue() >= MIN_TOGETHER)
				.sorted(Map.Entry.<List<Long>, Long>comparingByValue().reversed()
						.thenComparing(e -> e.getKey().get(0)).thenComparing(e -> e.getKey().get(1)))
				.limit(limit).toList();
	}

	private static Map<List<Long>, Long> countPairs(List<Set<Long>> baskets) {
		Map<List<Long>, Long> counts = new HashMap<>();
		for (Set<Long> basket : baskets) {
			List<Long> ids = basket.stream().sorted(Comparator.naturalOrder()).toList();
			for (int i = 0; i < ids.size(); i++) {
				for (int j = i + 1; j < ids.size(); j++) {
					counts.merge(List.of(ids.get(i), ids.get(j)), 1L, Long::sum);
				}
			}
		}
		return counts;
	}
}
