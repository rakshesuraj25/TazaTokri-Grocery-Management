package com.tazatokri.delivery;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.regex.Pattern;

import org.springframework.stereotype.Service;

import com.tazatokri.common.BadRequestException;

/**
 * Which delivery round an order comes with. Before the last order time: this evening. Later: tomorrow morning. Placed
 * at night, up to two hours before the morning round starts: this morning.
 */
@Service
public class DeliveryHoursService {

	/** What the shop needs to pack before the morning round. */
	static final int PACKING_HOURS = 2;
	private static final Pattern TIME = Pattern.compile("([01]\\d|2[0-3]):[0-5]\\d");

	public record Hours(boolean shown, String morningFrom, String morningTo, String eveningFrom, String eveningTo) {
		/** As recommended to the owner on 29 Dec 2026. */
		public static final Hours USUAL = new Hours(true, "08:00", "11:00", "17:00", "20:00");
	}

	/** {@code from} and {@code to} are null when only the day is promised. */
	public record Promise(LocalDate day, String from, String to) {}

	private final DeliveryHoursRepository repository;
	private final DeliveryRules rules;
	private final Clock clock;
	/** Read with every visit to the shop, so it is not fetched from the database each time. */
	private volatile Hours current;

	public DeliveryHoursService(DeliveryHoursRepository repository, DeliveryRules rules, Clock clock) {
		this.repository = repository;
		this.rules = rules;
		this.clock = clock;
	}

	public Hours current() {
		Hours h = current;
		if (h == null) {
			h = repository.findById(DeliveryHours.ONLY_ID)
					.map(d -> new Hours(d.isShown(), d.getMorningFrom(), d.getMorningTo(), d.getEveningFrom(), d.getEveningTo()))
					.orElse(Hours.USUAL);
			current = h;
		}
		return h;
	}

	public synchronized Hours save(Hours wanted) {
		if (wanted == null) throw new BadRequestException("The delivery hours are missing");
		for (String time : new String[] { wanted.morningFrom(), wanted.morningTo(), wanted.eveningFrom(), wanted.eveningTo() }) {
			if (time == null || !TIME.matcher(time).matches()) throw new BadRequestException("Choose a time for every field");
		}
		if (wanted.morningFrom().compareTo(wanted.morningTo()) >= 0
				|| wanted.morningTo().compareTo(wanted.eveningFrom()) > 0
				|| wanted.eveningFrom().compareTo(wanted.eveningTo()) >= 0) {
			throw new BadRequestException("The morning round must end before the evening round starts");
		}
		repository.save(new DeliveryHours(wanted, LocalDateTime.now(clock)));
		current = wanted;
		return wanted;
	}

	public Promise promiseFor(LocalDateTime orderedAt) {
		Hours h = current();
		if (!h.shown()) return new Promise(rules.deliveryDateFor(orderedAt), null, null);
		LocalDate today = orderedAt.toLocalDate();
		LocalTime time = orderedAt.toLocalTime();
		// Compared in minutes: a round that starts at 01:00 must not wrap to the evening before.
		if (time.toSecondOfDay() < LocalTime.parse(h.morningFrom()).toSecondOfDay() - PACKING_HOURS * 3600) {
			return new Promise(today, h.morningFrom(), h.morningTo());
		}
		// The evening round is over at its end, whatever the last order time says.
		if (time.isBefore(rules.getSnapshot().cutoff()) && time.isBefore(LocalTime.parse(h.eveningTo()))) {
			return new Promise(today, h.eveningFrom(), h.eveningTo());
		}
		return new Promise(today.plusDays(1), h.morningFrom(), h.morningTo());
	}
}
