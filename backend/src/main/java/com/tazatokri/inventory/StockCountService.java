package com.tazatokri.inventory;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.tazatokri.catalog.UnitType;
import com.tazatokri.catalog.Vegetable;
import com.tazatokri.catalog.VegetableRepository;
import com.tazatokri.common.BadRequestException;
import com.tazatokri.common.DuplicateResourceException;
import com.tazatokri.common.ResourceNotFoundException;
import com.tazatokri.pricing.VegetablePrice;
import com.tazatokri.pricing.VegetablePriceRepository;
import com.tazatokri.user.UserRepository;

/**
 * The daily count: the ten vegetables where a wrong number costs the shop most. Anybody at the counter counts;
 * a difference changes the stock only when the owner accepts it, the same as every other stock correction.
 */
@Service
public class StockCountService {

	static final int ITEMS_A_DAY = 10;
	/** A vegetable not counted for this many days (or never) has the full weight in the list. */
	private static final int FULL_WEIGHT_DAYS = 7;
	private static final int LOOK_BACK_DAYS = 30;

	/** Why a vegetable is on today's list. */
	public enum Reason {
		OFTEN_WRONG, WASTED, SELLS_A_LOT, NOT_COUNTED
	}

	public record Count(Long id, BigDecimal appQuantity, BigDecimal countedQuantity, BigDecimal difference,
			StockCount.Status status, LocalDateTime countedAt) {
		static Count from(StockCount c) {
			return new Count(c.getId(), c.getAppQuantity(), c.getCountedQuantity(), c.getDifference(), c.getStatus(),
					c.getCountedAt());
		}
	}

	/** {@code count} is empty until somebody counts: the screen does not show the app's number before that. */
	public record Item(Long vegetableId, String nameEn, String nameMr, String nameHi, UnitType unit, Reason reason,
			LocalDate lastCountedOn, Count count) {}

	public record Waiting(Long id, Long vegetableId, String nameEn, String nameMr, String nameHi, UnitType unit,
			BigDecimal appQuantity, BigDecimal countedQuantity, BigDecimal difference, BigDecimal value,
			LocalDateTime countedAt, String countedBy) {}

	private record Risk(Vegetable vegetable, BigDecimal score, Reason reason, LocalDate lastCountedOn) {}

	private final StockCountRepository counts;
	private final InventoryService inventory;
	private final StockMovementRepository movements;
	private final VegetableRepository vegetables;
	private final VegetablePriceRepository prices;
	private final UserRepository users;
	private final Clock clock;

	public StockCountService(StockCountRepository counts, InventoryService inventory, StockMovementRepository movements,
			VegetableRepository vegetables, VegetablePriceRepository prices, UserRepository users, Clock clock) {
		this.counts = counts;
		this.inventory = inventory;
		this.movements = movements;
		this.vegetables = vegetables;
		this.prices = prices;
		this.users = users;
		this.clock = clock;
	}

	@Transactional(readOnly = true)
	public List<Item> today() {
		LocalDate today = LocalDate.now(clock);
		List<StockCount> recent = counts.findByCountedOnGreaterThanEqualOrderByIdAsc(today.minusDays(LOOK_BACK_DAYS));
		Map<Long, StockCount> latest = new HashMap<>();
		recent.forEach(c -> latest.put(c.getVegetableId(), c));

		List<Item> out = new ArrayList<>();
		List<Risk> open = new ArrayList<>();
		for (Risk r : risks(today, recent, latest)) {
			StockCount last = latest.get(r.vegetable().getId());
			if (last != null && last.getCountedOn().equals(today)) out.add(item(r, Count.from(last)));
			else open.add(r);
		}
		// Counted ones stay on the list, so it does not grow a new line for every line that is finished.
		open.stream().sorted(Comparator.comparing(Risk::score).reversed()
				.thenComparing(r -> r.vegetable().getNameEn()))
				.limit(Math.max(0, ITEMS_A_DAY - out.size()))
				.forEach(r -> out.add(item(r, null)));
		out.sort(Comparator.comparing((Item i) -> i.count() != null));
		return out;
	}

	@Transactional
	public Count count(Long vegetableId, BigDecimal counted, String actorPhone, boolean owner) {
		// The same lock every sale takes, so the app's number cannot move while we compare.
		vegetables.findByIdForUpdate(vegetableId).filter(Vegetable::isActive)
				.orElseThrow(() -> new ResourceNotFoundException("Vegetable not found: " + vegetableId));
		Long userId = userId(actorPhone);
		counts.replaceWaiting(vegetableId);
		StockCount saved = counts.save(new StockCount(vegetableId, LocalDateTime.now(clock), userId,
				movements.currentStock(vegetableId), counted.setScale(3, RoundingMode.HALF_UP)));
		if (owner && saved.getStatus() == StockCount.Status.WAITING) {
			accept(saved, userId, actorPhone);
			return new Count(saved.getId(), saved.getAppQuantity(), saved.getCountedQuantity(), saved.getDifference(),
					StockCount.Status.ACCEPTED, saved.getCountedAt());
		}
		return Count.from(saved);
	}

	@Transactional(readOnly = true)
	public List<Waiting> waiting() {
		List<StockCount> open = counts.findByStatusOrderByIdAsc(StockCount.Status.WAITING);
		if (open.isEmpty()) return List.of();
		Map<Long, Vegetable> byId = new HashMap<>();
		vegetables.findAllById(open.stream().map(StockCount::getVegetableId).toList()).forEach(v -> byId.put(v.getId(), v));
		Map<Long, String> people = new HashMap<>();
		users.findAllById(open.stream().map(StockCount::getCountedBy).distinct().toList())
				.forEach(u -> people.put(u.getId(), u.getFullName()));
		Map<Long, BigDecimal> price = priceById();
		return open.stream().filter(c -> byId.containsKey(c.getVegetableId())).map(c -> {
			Vegetable v = byId.get(c.getVegetableId());
			BigDecimal p = price.get(v.getId());
			return new Waiting(c.getId(), v.getId(), v.getNameEn(), v.getNameMr(), v.getNameHi(), v.getBaseUnit(),
					c.getAppQuantity(), c.getCountedQuantity(), c.getDifference(),
					p == null ? null : c.getDifference().multiply(p).setScale(2, RoundingMode.HALF_UP), c.getCountedAt(),
					people.get(c.getCountedBy()));
		}).toList();
	}

	@Transactional
	public void accept(Long id, String actorPhone) {
		StockCount c = counts.findById(id).orElseThrow(() -> new ResourceNotFoundException("Count not found: " + id));
		accept(c, userId(actorPhone), actorPhone);
	}

	@Transactional
	public void reject(Long id, String actorPhone) {
		decide(id, StockCount.Status.REJECTED, userId(actorPhone));
	}

	/** The difference is added, not the counted number, so sales made since the count stay correct. */
	private void accept(StockCount c, Long userId, String actorPhone) {
		decide(c.getId(), StockCount.Status.ACCEPTED, userId);
		inventory.record(c.getVegetableId(), MovementType.ADJUSTMENT, c.getDifference(),
				"Daily count: counted " + plain(c.getCountedQuantity()) + ", app had " + plain(c.getAppQuantity()),
				"STOCK_COUNT", c.getId(), actorPhone);
	}

	private void decide(Long id, StockCount.Status status, Long userId) {
		if (counts.decide(id, status, userId, LocalDateTime.now(clock)) != 1) {
			throw new DuplicateResourceException("This count is already decided");
		}
	}

	private List<Risk> risks(LocalDate today, List<StockCount> recent, Map<Long, StockCount> latest) {
		List<Vegetable> active = vegetables.findByActiveTrueOrderByNameEnAsc();
		if (active.isEmpty()) return List.of();
		List<Long> ids = active.stream().map(Vegetable::getId).toList();
		LocalDateTime now = LocalDateTime.now(clock);

		Map<Long, BigDecimal> stock = new HashMap<>();
		movements.stockForVegetables(ids).forEach(s -> stock.put(s.getVegetableId(), s.getQty()));
		Map<Long, BigDecimal> soldWeek = new HashMap<>();
		movements.movementsForVegetablesBetween(ids, now.minusDays(7), now).forEach(m -> {
			switch (m.getType()) {
				case SHOP_SALE, ONLINE_SALE, SHOP_SALE_CANCEL_RETURN, ONLINE_CANCEL_RETURN ->
					soldWeek.merge(m.getVegetableId(), m.getQty().negate(), BigDecimal::add);
				default -> { }
			}
		});
		Map<Long, BigDecimal> wasted = new HashMap<>();
		movements.wastageBetween(now.minusDays(LOOK_BACK_DAYS), now)
				.forEach(w -> wasted.put(w.getVegetableId(), w.getQty().abs()));
		Map<Long, BigDecimal> wrong = new HashMap<>();
		Map<Long, Integer> times = new HashMap<>();
		recent.stream().filter(c -> c.getStatus() != StockCount.Status.REPLACED && c.getStatus() != StockCount.Status.REJECTED)
				.forEach(c -> {
					wrong.merge(c.getVegetableId(), c.getDifference().abs(), BigDecimal::add);
					times.merge(c.getVegetableId(), 1, Integer::sum);
				});
		Map<Long, BigDecimal> price = priceById();

		List<Risk> out = new ArrayList<>();
		for (Vegetable v : active) {
			Long id = v.getId();
			BigDecimal sold = soldWeek.getOrDefault(id, BigDecimal.ZERO).max(BigDecimal.ZERO);
			boolean countedToday = latest.containsKey(id) && latest.get(id).getCountedOn().equals(today);
			if (stock.getOrDefault(id, BigDecimal.ZERO).signum() == 0 && sold.signum() == 0 && !countedToday) continue;

			// Everything in rupees a day, so onions and coriander can be compared.
			BigDecimal rate = price.getOrDefault(id, BigDecimal.ONE);
			BigDecimal soldValue = aDay(sold, 7).multiply(rate);
			BigDecimal wasteValue = aDay(wasted.getOrDefault(id, BigDecimal.ZERO), LOOK_BACK_DAYS).multiply(rate)
					.multiply(BigDecimal.TWO);
			BigDecimal wrongValue = aDay(wrong.getOrDefault(id, BigDecimal.ZERO), times.getOrDefault(id, 1)).multiply(rate);

			LocalDate last = latest.containsKey(id) ? latest.get(id).getCountedOn() : null;
			long days = last == null ? FULL_WEIGHT_DAYS : Math.min(FULL_WEIGHT_DAYS, ChronoUnit.DAYS.between(last, today));
			BigDecimal sum = soldValue.add(wasteValue).add(wrongValue);
			Reason reason = sum.signum() == 0 ? Reason.NOT_COUNTED
					: wrongValue.compareTo(soldValue.max(wasteValue)) >= 0 ? Reason.OFTEN_WRONG
					: wasteValue.compareTo(soldValue) > 0 ? Reason.WASTED : Reason.SELLS_A_LOT;
			out.add(new Risk(v, sum.multiply(BigDecimal.valueOf(days)), reason, last));
		}
		return out;
	}

	private static BigDecimal aDay(BigDecimal total, int days) {
		return total.divide(BigDecimal.valueOf(days), 4, RoundingMode.HALF_UP);
	}

	private Map<Long, BigDecimal> priceById() {
		Map<Long, BigDecimal> price = new HashMap<>();
		for (VegetablePrice p : prices.findAllCurrent()) price.put(p.getVegetable().getId(), p.getPricePerUnit());
		return price;
	}

	private static Item item(Risk r, Count count) {
		Vegetable v = r.vegetable();
		return new Item(v.getId(), v.getNameEn(), v.getNameMr(), v.getNameHi(), v.getBaseUnit(), r.reason(),
				r.lastCountedOn(), count);
	}

	private Long userId(String phone) {
		return users.findByPhone(phone).orElseThrow(() -> new BadRequestException("Unknown user")).getId();
	}

	private static String plain(BigDecimal n) {
		return n.stripTrailingZeros().toPlainString();
	}
}
