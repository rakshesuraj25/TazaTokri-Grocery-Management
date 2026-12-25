package com.tazatokri.mandi;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeSet;

import com.tazatokri.catalog.Vegetable;

/**
 * Wholesale price per kg of each shop vegetable in one city. A city can have several markets ("APMC Pune",
 * "Pune(Moshi)"): their usual prices are averaged. Pure: no database.
 */
public final class CityPrices {

	/** Some rows are priced per 100 bunches or typed wrongly. Beyond this many times the usual price, a row is ignored. */
	private static final BigDecimal TOO_FAR = BigDecimal.valueOf(4);
	private static final BigDecimal QUINTAL_KG = BigDecimal.valueOf(100);
	/** Below this, with nothing to compare to, a price per kg is not believable. */
	private static final BigDecimal LOWEST = BigDecimal.valueOf(2);

	/** {@code cityPrice} is false when the city had no believable price and the average of all markets is used. */
	public record Price(BigDecimal perKg, BigDecimal previousPerKg, BigDecimal allMarketsPerKg, LocalDate date,
			boolean cityPrice) {}

	private CityPrices() {}

	/** "APMC Pune", "APMC  Pune", "Pune(Moshi)" and "Mumbai-Onion & Potato Market" belong to Pune, Pune and Mumbai. */
	public static String city(String market) {
		String s = market == null ? "" : market.replaceAll("\\s+", " ").trim();
		s = s.replaceFirst("(?i)^APMC ", "").replaceAll("[(\\-].*$", "").trim();
		if (s.isEmpty()) return market == null ? "" : market.trim();
		return Character.toUpperCase(s.charAt(0)) + s.substring(1).toLowerCase(java.util.Locale.ROOT);
	}

	public static List<String> cities(List<MandiPrice> rows) {
		TreeSet<String> out = new TreeSet<>();
		for (MandiPrice r : rows) out.add(city(r.getMarket()));
		return List.copyOf(out);
	}

	/** {@code rows} may hold several days; the newest day a vegetable has in the city counts, the one before is "previous". */
	public static Map<Long, Price> forCity(String city, List<MandiPrice> rows, List<Vegetable> shop) {
		Map<String, List<MandiPrice>> byCommodity = new LinkedHashMap<>();
		for (MandiPrice r : rows) byCommodity.computeIfAbsent(r.getCommodity(), k -> new ArrayList<>()).add(r);

		Map<Long, List<List<MandiPrice>>> direct = new HashMap<>();
		Map<Long, List<List<MandiPrice>>> alias = new HashMap<>();
		for (var e : byCommodity.entrySet()) {
			Vegetable v = MandiPriceService.match(e.getKey(), shop);
			if (v == null) continue;
			boolean sameName = MandiPriceService.words(e.getKey()).stream()
					.anyMatch(MandiPriceService.words(v.getNameEn())::contains);
			(sameName ? direct : alias).computeIfAbsent(v.getId(), k -> new ArrayList<>()).add(e.getValue());
		}

		Map<Long, Price> out = new HashMap<>();
		for (Vegetable v : shop) {
			List<List<MandiPrice>> named = new ArrayList<>(direct.getOrDefault(v.getId(), List.of()));
			named.addAll(alias.getOrDefault(v.getId(), List.of())); // our own name first, then mandi spellings
			Price found = null;
			for (List<MandiPrice> list : named) {
				Price p = price(city, list);
				if (p != null && (found == null || p.cityPrice() && !found.cityPrice())) found = p;
			}
			if (found != null) out.put(v.getId(), found);
		}
		return out;
	}

	private static Price price(String city, List<MandiPrice> all) {
		BigDecimal usual = median(all.stream().map(MandiPrice::getModalPrice).toList());
		List<MandiPrice> ok = all.stream().filter(r -> believable(r.getModalPrice(), usual, all.size())).toList();
		if (ok.isEmpty()) return null;
		LocalDate newest = ok.stream().map(MandiPrice::getPriceDate).max(Comparator.naturalOrder()).orElseThrow();
		BigDecimal everywhere = average(ok.stream().filter(r -> r.getPriceDate().equals(newest)).toList());

		List<MandiPrice> here = ok.stream().filter(r -> city(r.getMarket()).equalsIgnoreCase(city)).toList();
		if (here.isEmpty()) return new Price(everywhere, null, everywhere, newest, false);
		List<LocalDate> days = here.stream().map(MandiPrice::getPriceDate).distinct().sorted(Comparator.reverseOrder()).toList();
		BigDecimal now = average(here.stream().filter(r -> r.getPriceDate().equals(days.get(0))).toList());
		BigDecimal before = days.size() < 2 ? null
				: average(here.stream().filter(r -> r.getPriceDate().equals(days.get(1))).toList());
		return new Price(now, before, everywhere, days.get(0), true);
	}

	private static boolean believable(BigDecimal perQuintal, BigDecimal usual, int rows) {
		if (perQuintal.compareTo(LOWEST.multiply(QUINTAL_KG)) < 0) return false;
		if (rows < 3) return true;
		return perQuintal.multiply(TOO_FAR).compareTo(usual) >= 0 && perQuintal.compareTo(usual.multiply(TOO_FAR)) <= 0;
	}

	private static BigDecimal median(List<BigDecimal> values) {
		List<BigDecimal> s = values.stream().sorted().toList();
		return s.get(s.size() / 2);
	}

	private static BigDecimal average(List<MandiPrice> rows) {
		BigDecimal sum = rows.stream().map(MandiPrice::getModalPrice).reduce(BigDecimal.ZERO, BigDecimal::add);
		return sum.divide(BigDecimal.valueOf(rows.size()), 6, RoundingMode.HALF_UP).divide(QUINTAL_KG, 2, RoundingMode.HALF_UP);
	}
}
