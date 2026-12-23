package com.tazatokri.report;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.tazatokri.catalog.AvailabilityChange;
import com.tazatokri.catalog.AvailabilityChangeRepository;
import com.tazatokri.catalog.UnitType;
import com.tazatokri.catalog.Vegetable;
import com.tazatokri.catalog.VegetableRepository;
import com.tazatokri.common.BadRequestException;
import com.tazatokri.complaint.OrderComplaint;
import com.tazatokri.complaint.OrderComplaintRepository;
import com.tazatokri.order.CustomerOrder;
import com.tazatokri.order.CustomerOrderRepository;
import com.tazatokri.order.OrderFlowService;
import com.tazatokri.order.OrderItem;
import com.tazatokri.order.OrderStatus;
import com.tazatokri.order.OrderStatusHistory;
import com.tazatokri.order.OrderStatusHistoryRepository;

/**
 * Phase 5.1: sales the shop could have made in a month but did not, per vegetable. Read-only.
 *
 * <p>A sale counts as missed when an online order line was packed short or not at all, or the order was
 * cancelled (by the shop, by the customer, or because online payment ran out of time). Amounts use the price
 * the customer saw when ordering. Days an item was switched off are counted from the availability history,
 * which exists only from the day it was added (V20).
 */
@Service
public class MissedSalesService {

	private static final Set<OrderStatus> PACKED = Set.of(OrderStatus.PACKED, OrderStatus.OUT_FOR_DELIVERY,
			OrderStatus.DELIVERED);

	private final CustomerOrderRepository orders;
	private final OrderStatusHistoryRepository history;
	private final OrderComplaintRepository complaints;
	private final VegetableRepository vegetables;
	private final AvailabilityChangeRepository availability;
	private final Clock clock;

	public MissedSalesService(CustomerOrderRepository orders, OrderStatusHistoryRepository history,
			OrderComplaintRepository complaints, VegetableRepository vegetables,
			AvailabilityChangeRepository availability, Clock clock) {
		this.orders = orders;
		this.history = history;
		this.complaints = complaints;
		this.vegetables = vegetables;
		this.availability = availability;
		this.clock = clock;
	}

	/** How a missed order line came about. */
	public enum Kind { PACKED, SHOP_CANCELLED, CUSTOMER_CANCELLED, PAYMENT_EXPIRED }

	/** One order line, reduced to what the report needs. {@code packed} is null unless the order was packed. */
	public record Fact(long orderId, Kind kind, long vegetableId, BigDecimal ordered, BigDecimal packed,
			BigDecimal unitPrice) {
	}

	public record Veg(long id, String nameEn, String nameMr, String nameHi, UnitType baseUnit) {
	}

	public record Switch(LocalDateTime at, boolean available) {
	}

	public record Line(long vegetableId, String nameEn, String nameMr, String nameHi, UnitType baseUnit,
			BigDecimal shortPackedQty, BigDecimal shortPackedAmount, BigDecimal notPackedQty,
			BigDecimal notPackedAmount, BigDecimal shopCancelledQty, BigDecimal shopCancelledAmount,
			BigDecimal customerCancelledQty, BigDecimal customerCancelledAmount, BigDecimal expiredQty,
			BigDecimal expiredAmount, int unavailableDays, int ordersAffected, BigDecimal missedAmount) {
	}

	public record Totals(BigDecimal missedAmount, BigDecimal shortPackedAmount, BigDecimal notPackedAmount,
			BigDecimal shopCancelledAmount, BigDecimal customerCancelledAmount, BigDecimal expiredAmount,
			BigDecimal packedExtraAmount, int ordersAffected, int shopCancelledOrders, int customerCancelledOrders,
			int expiredOrders, int complaints, BigDecimal complaintRefunds) {
	}

	/**
	 * @param availabilityHistoryFrom first day switches were recorded, or null if none yet; days before it
	 *        cannot be counted as unavailable
	 */
	public record Report(String month, LocalDate from, LocalDate to, LocalDate availabilityHistoryFrom,
			Totals totals, List<Line> lines) {
	}

	@Transactional(readOnly = true)
	public Report forMonth(String month) {
		LocalDate today = LocalDate.now(clock);
		YearMonth ym;
		try {
			ym = month == null || month.isBlank() ? YearMonth.from(today) : YearMonth.parse(month);
		} catch (java.time.format.DateTimeParseException e) {
			throw new BadRequestException("Month must look like 2026-12");
		}
		if (ym.isAfter(YearMonth.from(today))) {
			throw new BadRequestException("That month has not started yet");
		}
		LocalDateTime from = ym.atDay(1).atStartOfDay();
		LocalDateTime to = ym.plusMonths(1).atDay(1).atStartOfDay();

		List<CustomerOrder> placed = orders.findAllCreatedBetween(from, to);
		List<Long> cancelledIds = placed.stream().filter(o -> o.getStatus() == OrderStatus.CANCELLED)
				.map(CustomerOrder::getId).toList();
		Map<Long, String> cancelRole = new HashMap<>();
		if (!cancelledIds.isEmpty()) {
			for (OrderStatusHistory h : history.findByOrderIdInAndDimensionAndNewStatus(cancelledIds, "ORDER",
					OrderStatus.CANCELLED.name())) {
				cancelRole.put(h.getOrderId(), h.getActorRole());
			}
		}

		List<Fact> facts = new ArrayList<>();
		for (CustomerOrder o : placed) {
			Kind kind = kindOf(o, cancelRole.get(o.getId()));
			if (kind == null) {
				continue; // still open: nothing is missed yet
			}
			for (OrderItem i : o.getItems()) {
				facts.add(new Fact(o.getId(), kind, i.getVegetable().getId(), i.getQuantity(),
						kind == Kind.PACKED ? i.getActualQuantity() : null, i.getUnitPrice()));
			}
		}

		Map<Long, Veg> vegs = new HashMap<>();
		for (Vegetable v : vegetables.findAll()) {
			vegs.put(v.getId(), new Veg(v.getId(), v.getNameEn(), v.getNameMr(), v.getNameHi(), v.getBaseUnit()));
		}

		Map<Long, List<Switch>> switches = new HashMap<>();
		LocalDate historyFrom = null;
		for (AvailabilityChange c : availability.findAllBefore(to)) {
			switches.computeIfAbsent(c.getVegetableId(), k -> new ArrayList<>())
					.add(new Switch(c.getChangedAt(), c.isAvailable()));
			LocalDate d = c.getChangedAt().toLocalDate();
			if (historyFrom == null || d.isBefore(historyFrom)) {
				historyFrom = d;
			}
		}

		List<OrderComplaint> monthComplaints = complaints.findByCreatedAtGreaterThanEqualAndCreatedAtLessThan(from,
				to);
		BigDecimal refunds = monthComplaints.stream()
				.filter(c -> c.getStatus() == OrderComplaint.Status.APPROVED && c.getApprovedAmount() != null)
				.map(OrderComplaint::getApprovedAmount).reduce(BigDecimal.ZERO, BigDecimal::add);

		return build(ym, today, facts, vegs, switches, historyFrom, monthComplaints.size(), refunds);
	}

	/** Packed, or which kind of cancellation; null while the order is still open. */
	static Kind kindOf(CustomerOrder o, String cancelActorRole) {
		if (PACKED.contains(o.getStatus())) {
			return Kind.PACKED;
		}
		if (o.getStatus() != OrderStatus.CANCELLED) {
			return null;
		}
		if (OrderFlowService.EXPIRED_REASON.equals(o.getCancelReason())) {
			return Kind.PAYMENT_EXPIRED;
		}
		// No history row (very old orders): counted as the shop's, so a missed sale is never hidden.
		return "CUSTOMER".equals(cancelActorRole) ? Kind.CUSTOMER_CANCELLED : Kind.SHOP_CANCELLED;
	}

	/** Pure calculation, kept apart from the database so tests can check every number. */
	public static Report build(YearMonth month, LocalDate today, List<Fact> facts, Map<Long, Veg> vegs,
			Map<Long, List<Switch>> switches, LocalDate historyFrom, int complaintCount, BigDecimal refunds) {

		Map<Long, Acc> acc = new LinkedHashMap<>();
		Set<Long> affected = new HashSet<>();
		Set<Long> shopOrders = new HashSet<>();
		Set<Long> customerOrders = new HashSet<>();
		Set<Long> expiredOrders = new HashSet<>();
		BigDecimal extra = BigDecimal.ZERO;

		for (Fact f : facts) {
			Acc a = acc.computeIfAbsent(f.vegetableId(), k -> new Acc());
			BigDecimal ordered = f.ordered();
			switch (f.kind()) {
				case PACKED -> {
					BigDecimal packed = f.packed() == null ? ordered : f.packed();
					BigDecimal gap = ordered.subtract(packed);
					if (packed.signum() == 0) {
						a.notPackedQty = a.notPackedQty.add(ordered);
						a.notPackedAmount = a.notPackedAmount.add(money(ordered, f.unitPrice()));
						a.orders.add(f.orderId());
					} else if (gap.signum() > 0) {
						a.shortPackedQty = a.shortPackedQty.add(gap);
						a.shortPackedAmount = a.shortPackedAmount.add(money(gap, f.unitPrice()));
						a.orders.add(f.orderId());
					} else if (gap.signum() < 0) {
						extra = extra.add(money(gap.negate(), f.unitPrice()));
					}
				}
				case SHOP_CANCELLED -> {
					a.shopQty = a.shopQty.add(ordered);
					a.shopAmount = a.shopAmount.add(money(ordered, f.unitPrice()));
					a.orders.add(f.orderId());
					shopOrders.add(f.orderId());
				}
				case CUSTOMER_CANCELLED -> {
					a.customerQty = a.customerQty.add(ordered);
					a.customerAmount = a.customerAmount.add(money(ordered, f.unitPrice()));
					a.orders.add(f.orderId());
					customerOrders.add(f.orderId());
				}
				case PAYMENT_EXPIRED -> {
					a.expiredQty = a.expiredQty.add(ordered);
					a.expiredAmount = a.expiredAmount.add(money(ordered, f.unitPrice()));
					a.orders.add(f.orderId());
					expiredOrders.add(f.orderId());
				}
			}
		}

		LocalDate first = month.atDay(1);
		LocalDate last = month.atEndOfMonth().isAfter(today) ? today : month.atEndOfMonth();
		for (Map.Entry<Long, List<Switch>> e : switches.entrySet()) {
			int days = unavailableDays(e.getValue(), first, last);
			if (days > 0) {
				acc.computeIfAbsent(e.getKey(), k -> new Acc()).unavailableDays = days;
			}
		}

		List<Line> lines = new ArrayList<>();
		BigDecimal tShort = BigDecimal.ZERO, tNot = BigDecimal.ZERO, tShop = BigDecimal.ZERO,
				tCustomer = BigDecimal.ZERO, tExpired = BigDecimal.ZERO;
		for (Map.Entry<Long, Acc> e : acc.entrySet()) {
			Acc a = e.getValue();
			BigDecimal missed = a.shortPackedAmount.add(a.notPackedAmount).add(a.shopAmount).add(a.customerAmount)
					.add(a.expiredAmount);
			if (missed.signum() == 0 && a.unavailableDays == 0) {
				continue;
			}
			affected.addAll(a.orders);
			tShort = tShort.add(a.shortPackedAmount);
			tNot = tNot.add(a.notPackedAmount);
			tShop = tShop.add(a.shopAmount);
			tCustomer = tCustomer.add(a.customerAmount);
			tExpired = tExpired.add(a.expiredAmount);
			Veg v = vegs.get(e.getKey());
			lines.add(new Line(e.getKey(), v != null ? v.nameEn() : "#" + e.getKey(), v != null ? v.nameMr() : null,
					v != null ? v.nameHi() : null, v != null ? v.baseUnit() : null, a.shortPackedQty,
					a.shortPackedAmount, a.notPackedQty, a.notPackedAmount, a.shopQty, a.shopAmount, a.customerQty,
					a.customerAmount, a.expiredQty, a.expiredAmount, a.unavailableDays, a.orders.size(), missed));
		}
		lines.sort(Comparator.comparing(Line::missedAmount).reversed()
				.thenComparing(Comparator.comparingInt(Line::unavailableDays).reversed())
				.thenComparing(Line::nameEn));

		BigDecimal total = tShort.add(tNot).add(tShop).add(tCustomer).add(tExpired);
		Totals totals = new Totals(total, tShort, tNot, tShop, tCustomer, tExpired, extra, affected.size(),
				shopOrders.size(), customerOrders.size(), expiredOrders.size(), complaintCount,
				refunds.setScale(2, RoundingMode.HALF_UP));
		return new Report(month.toString(), first, month.atEndOfMonth(), historyFrom, totals, lines);
	}

	/**
	 * Calendar days from {@code first} to {@code last} on which the item was switched off at any moment.
	 * Before its first recorded switch the item is taken as available: the shop default.
	 */
	static int unavailableDays(List<Switch> switches, LocalDate first, LocalDate last) {
		if (last.isBefore(first)) {
			return 0;
		}
		List<Switch> sorted = switches.stream().sorted(Comparator.comparing(Switch::at)).toList();
		boolean available = true;
		int idx = 0;
		LocalDateTime start = first.atStartOfDay();
		while (idx < sorted.size() && sorted.get(idx).at().isBefore(start)) {
			available = sorted.get(idx).available();
			idx++;
		}
		int days = 0;
		for (LocalDate d = first; !d.isAfter(last); d = d.plusDays(1)) {
			boolean offToday = !available;
			LocalDateTime end = d.plusDays(1).atStartOfDay();
			while (idx < sorted.size() && sorted.get(idx).at().isBefore(end)) {
				available = sorted.get(idx).available();
				if (!available) {
					offToday = true;
				}
				idx++;
			}
			if (offToday) {
				days++;
			}
		}
		return days;
	}

	private static BigDecimal money(BigDecimal qty, BigDecimal price) {
		return qty.multiply(price).setScale(2, RoundingMode.HALF_UP);
	}

	private static final class Acc {
		BigDecimal shortPackedQty = BigDecimal.ZERO, shortPackedAmount = BigDecimal.ZERO;
		BigDecimal notPackedQty = BigDecimal.ZERO, notPackedAmount = BigDecimal.ZERO;
		BigDecimal shopQty = BigDecimal.ZERO, shopAmount = BigDecimal.ZERO;
		BigDecimal customerQty = BigDecimal.ZERO, customerAmount = BigDecimal.ZERO;
		BigDecimal expiredQty = BigDecimal.ZERO, expiredAmount = BigDecimal.ZERO;
		int unavailableDays;
		Set<Long> orders = new HashSet<>();
	}
}
