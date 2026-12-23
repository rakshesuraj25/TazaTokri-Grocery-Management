package com.tazatokri.retention;

import java.time.Clock;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.TreeSet;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.tazatokri.order.CustomerOrderRepository;
import com.tazatokri.user.User;
import com.tazatokri.user.UserRepository;

/**
 * Phase 5.4, owner: regular customers who are now overdue compared with their own habit. Someone who
 * orders every 4 days is overdue after 10 days; someone who orders every 2 weeks only after 4 weeks.
 * A fixed "inactive after N days" rule (the existing Inactive group) treats both the same.
 */
@Service
public class QuietRegularsService {

	/** Orders on this many different days in the window make a customer "regular". */
	public static final int MIN_ORDER_DAYS = 4;
	/** Overdue once the gap is this many times their usual gap... */
	public static final int OVERDUE_FACTOR = 2;
	/** ...and at least this many days, so a daily customer missing two days is not flagged. */
	public static final int MIN_QUIET_DAYS = 10;
	public static final int WINDOW_DAYS = 180;
	public static final int MAX_ROWS = 50;

	public record QuietRegular(Long customerId, String fullName, String phone, int orderDays, int usualGapDays,
			long daysSinceLast, LocalDate lastOrderDate) {}

	public record QuietRegularsDto(int windowDays, int minOrderDays, List<QuietRegular> customers) {}

	/** Pure result before names are added. */
	public record Habit(Long customerId, int orderDays, int usualGapDays, long daysSinceLast, LocalDate lastOrderDate) {}

	private final CustomerOrderRepository orders;
	private final UserRepository users;
	private final Clock clock;

	public QuietRegularsService(CustomerOrderRepository orders, UserRepository users, Clock clock) {
		this.orders = orders;
		this.users = users;
		this.clock = clock;
	}

	@Transactional(readOnly = true)
	public QuietRegularsDto list() {
		LocalDate today = LocalDate.now(clock);
		Map<Long, List<LocalDate>> days = new TreeMap<>();
		for (var t : orders.findOrderTimesSince(today.minusDays(WINDOW_DAYS).atStartOfDay())) {
			days.computeIfAbsent(t.getCustomerId(), k -> new ArrayList<>()).add(t.getCreatedAt().toLocalDate());
		}
		List<Habit> quiet = find(days, today);
		Map<Long, User> byId = users.findAllById(quiet.stream().map(Habit::customerId).toList()).stream()
				.collect(Collectors.toMap(User::getId, Function.identity()));
		List<QuietRegular> rows = quiet.stream()
				.filter(h -> byId.containsKey(h.customerId()))
				.limit(MAX_ROWS)
				.map(h -> {
					User u = byId.get(h.customerId());
					return new QuietRegular(h.customerId(), u.getFullName(), u.getPhone(), h.orderDays(),
							h.usualGapDays(), h.daysSinceLast(), h.lastOrderDate());
				})
				.toList();
		return new QuietRegularsDto(WINDOW_DAYS, MIN_ORDER_DAYS, rows);
	}

	/** Pure: regulars past their own usual gap, the most overdue (relative to habit) first. */
	public static List<Habit> find(Map<Long, List<LocalDate>> orderDaysByCustomer, LocalDate today) {
		List<Habit> out = new ArrayList<>();
		for (var e : orderDaysByCustomer.entrySet()) {
			List<LocalDate> d = new ArrayList<>(new TreeSet<>(e.getValue())); // one per day, oldest first
			if (d.size() < MIN_ORDER_DAYS) continue;
			List<Long> gaps = new ArrayList<>();
			for (int i = 1; i < d.size(); i++) gaps.add(ChronoUnit.DAYS.between(d.get(i - 1), d.get(i)));
			int usual = (int) Math.max(1, median(gaps));
			LocalDate last = d.get(d.size() - 1);
			long since = ChronoUnit.DAYS.between(last, today);
			if (since >= Math.max(MIN_QUIET_DAYS, (long) OVERDUE_FACTOR * usual)) {
				out.add(new Habit(e.getKey(), d.size(), usual, since, last));
			}
		}
		out.sort(Comparator.comparingDouble((Habit h) -> (double) h.daysSinceLast() / h.usualGapDays()).reversed()
				.thenComparing(Habit::orderDays, Comparator.reverseOrder())
				.thenComparing(Habit::customerId));
		return out;
	}

	private static long median(List<Long> values) {
		List<Long> s = values.stream().sorted().toList();
		int n = s.size();
		return n % 2 == 1 ? s.get(n / 2) : Math.round((s.get(n / 2 - 1) + s.get(n / 2)) / 2.0);
	}
}
