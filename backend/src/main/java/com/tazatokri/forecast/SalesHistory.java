package com.tazatokri.forecast;

import java.time.LocalDate;
import java.util.HashSet;
import java.util.Map;
import java.util.NavigableMap;
import java.util.Set;

/**
 * How much of each vegetable was sold on each finished day. Today is left out, because it is not over yet.
 * A day that is missing had no sales at all (shop closed). These are estimates for buying, never money records.
 */
public record SalesHistory(NavigableMap<LocalDate, Map<Long, Sold>> days, LocalDate today) {

	public record Sold(double qty, double money) {
		static final Sold NOTHING = new Sold(0, 0);
	}

	/** Days on which the shop sold something. */
	public int openDays() {
		return days.size();
	}

	public Sold sold(long vegetableId, LocalDate day) {
		Map<Long, Sold> d = days.get(day);
		return d == null ? Sold.NOTHING : d.getOrDefault(vegetableId, Sold.NOTHING);
	}

	public Set<Long> vegetableIds() {
		Set<Long> ids = new HashSet<>();
		days.values().forEach(d -> ids.addAll(d.keySet()));
		return ids;
	}

	/** The later of the wanted day and the first day we have. Before that the app was not in use. */
	LocalDate from(LocalDate wanted) {
		return days.isEmpty() || wanted.isAfter(days.firstKey()) ? wanted : days.firstKey();
	}

	/** Average sold per calendar day, both ends included; closed days count as zero. */
	double average(long vegetableId, LocalDate from, LocalDate to) {
		LocalDate start = from(from);
		int n = 0;
		double sum = 0;
		for (LocalDate d = start; !d.isAfter(to); d = d.plusDays(1), n++) sum += sold(vegetableId, d).qty();
		return n == 0 ? 0 : sum / n;
	}
}
