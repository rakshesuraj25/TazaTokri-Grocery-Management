package com.tazatokri.mandi;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.TreeSet;
import java.util.stream.Collectors;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.tazatokri.catalog.UnitType;
import com.tazatokri.catalog.Vegetable;
import com.tazatokri.catalog.VegetableRepository;
import com.tazatokri.common.BadRequestException;
import com.tazatokri.pricing.VegetablePrice;
import com.tazatokri.pricing.VegetablePriceRepository;

/**
 * Phase 5.6, owner: load mandi (wholesale) prices from a price file and compare them with our prices.
 * Information only: nothing here changes a price.
 */
@Service
public class MandiPriceService {

	/** Selling for less than the mandi's usual price per kg is flagged. */
	public static final BigDecimal LOW_BELOW = BigDecimal.ONE;
	/** Selling for more than 2.5 times the mandi's usual price per kg is flagged as high. */
	public static final BigDecimal HIGH_ABOVE = new BigDecimal("2.5");
	public static final int MAX_CHARS = 3_000_000;
	/** Asks for the average of all markets in the file. Not choosing a market means the nearest one instead. */
	public static final String ALL_MARKETS = "ALL";
	private static final BigDecimal QUINTAL_KG = BigDecimal.valueOf(100);

	public enum Flag { BELOW_MANDI, HIGH, OK, NO_OUR_PRICE, NOT_PER_KG }

	public record ImportResult(int saved, int updated, List<Integer> skippedLines, LocalDate from, LocalDate to) {}

	public record Line(String commodity, int markets, BigDecimal mandiMinPerKg, BigDecimal mandiModalPerKg,
			BigDecimal mandiMaxPerKg, Long vegetableId, String nameEn, String nameMr, String nameHi,
			UnitType baseUnit, BigDecimal ourPrice, Integer ourVsMandiPercent, Flag flag) {}

	/**
	 * {@code market} is the one our prices are compared with; null = the average of all markets in the file.
	 * {@code nearestMarket} is the shop's nearest mandi, spelled as in the file when that day has it.
	 * {@code missingMarket} is the market that was wanted but has no prices that day, so another was used; else null.
	 */
	public record Comparison(LocalDate date, List<LocalDate> dates, List<String> markets, String market,
			String nearestMarket, String missingMarket, List<Line> lines, List<String> unmatched) {}

	private final MandiPriceRepository mandi;
	private final VegetableRepository vegetables;
	private final VegetablePriceRepository prices;
	private final Clock clock;
	private final String nearestMarket;

	public MandiPriceService(MandiPriceRepository mandi, VegetableRepository vegetables,
			VegetablePriceRepository prices, Clock clock,
			@Value("${app.mandi.nearest-market:APMC Pune}") String nearestMarket) {
		this.mandi = mandi;
		this.vegetables = vegetables;
		this.prices = prices;
		this.clock = clock;
		// Left empty: the shop has no nearest mandi, so always the average.
		this.nearestMarket = nearestMarket == null || nearestMarket.isBlank() ? ALL_MARKETS : nearestMarket.trim();
	}

	@Transactional
	public ImportResult importCsv(String csv) {
		if (csv == null || csv.isBlank()) throw new BadRequestException("The price file is empty");
		if (csv.length() > MAX_CHARS) throw new BadRequestException("The price file is too large");
		MandiCsv.Result parsed;
		try {
			parsed = MandiCsv.parse(csv);
		} catch (IllegalArgumentException e) {
			throw new BadRequestException(e.getMessage());
		}
		if (parsed.rows().isEmpty()) throw new BadRequestException("No price rows could be read from the file");

		Set<LocalDate> dates = parsed.rows().stream().map(MandiCsv.Row::date).collect(Collectors.toSet());
		Map<String, MandiPrice> existing = new HashMap<>();
		for (MandiPrice p : mandi.findByPriceDateIn(dates)) existing.put(key(p.getPriceDate(), p.getMarket(), p.getCommodity(), p.getVariety()), p);

		LocalDateTime now = LocalDateTime.now(clock);
		int saved = 0;
		int updated = 0;
		Map<String, MandiPrice> toSave = new LinkedHashMap<>();
		for (MandiCsv.Row r : parsed.rows()) {
			String k = key(r.date(), r.market(), r.commodity(), r.variety());
			MandiPrice p = toSave.get(k);
			if (p == null) p = existing.get(k);
			if (p == null) {
				p = new MandiPrice();
				p.setPriceDate(r.date());
				p.setMarket(r.market());
				p.setCommodity(r.commodity());
				p.setVariety(r.variety());
				saved++;
			} else if (!toSave.containsKey(k)) {
				updated++;
			}
			p.setMinPrice(r.min());
			p.setMaxPrice(r.max());
			p.setModalPrice(r.modal());
			p.setUploadedAt(now);
			toSave.put(k, p);
		}
		mandi.saveAll(toSave.values());
		TreeSet<LocalDate> sorted = new TreeSet<>(dates);
		return new ImportResult(saved, updated, parsed.skipped(), sorted.first(), sorted.last());
	}

	/** {@code market} empty = not chosen, so the shop's nearest mandi; {@link #ALL_MARKETS} = the average of all. */
	@Transactional(readOnly = true)
	public Comparison compare(LocalDate date, String market) {
		List<LocalDate> dates = mandi.findDates();
		LocalDate day = date != null ? date : (dates.isEmpty() ? null : dates.get(0));
		if (day == null) return new Comparison(null, List.of(), List.of(), null, nearestMarket, null, List.of(), List.of());
		List<MandiPrice> rows = mandi.findByPriceDateOrderByCommodityAscMarketAsc(day);
		Map<Long, BigDecimal> ours = new HashMap<>();
		for (VegetablePrice p : prices.findAllCurrent()) ours.put(p.getVegetable().getId(), p.getPricePerUnit());
		return build(day, dates, market, nearestMarket, rows, vegetables.findByActiveTrueOrderByNameEnAsc(), ours);
	}

	/**
	 * Pure. {@code asked} empty = compare with the {@code nearest} market, {@link #ALL_MARKETS} = with the average
	 * of all. A market without prices that day falls back to the nearest one, and that one to the average.
	 */
	public static Comparison build(LocalDate day, List<LocalDate> dates, String asked, String nearest,
			List<MandiPrice> rows, List<Vegetable> shop, Map<Long, BigDecimal> ourPrices) {
		List<String> markets = rows.stream().map(MandiPrice::getMarket).distinct().sorted().toList();
		String nearestHere = findMarket(nearest, markets);
		String wanted = asked == null || asked.isBlank() ? nearest : asked.trim();
		String market = null; // the average of all
		String missing = null;
		if (!ALL_MARKETS.equalsIgnoreCase(wanted)) {
			market = findMarket(wanted, markets);
			if (market == null) {
				missing = wanted;
				market = nearestHere;
			}
		}

		Map<String, List<MandiPrice>> byCommodity = new LinkedHashMap<>();
		for (MandiPrice r : rows) {
			if (market != null && !market.equals(r.getMarket())) continue;
			byCommodity.computeIfAbsent(r.getCommodity(), k -> new ArrayList<>()).add(r);
		}
		List<Line> lines = new ArrayList<>();
		List<String> unmatched = new ArrayList<>();
		for (var e : byCommodity.entrySet()) {
			List<MandiPrice> list = e.getValue();
			BigDecimal modal = perKg(avg(list.stream().map(MandiPrice::getModalPrice).toList()));
			BigDecimal min = perKg(avg(list.stream().map(MandiPrice::getMinPrice).filter(Objects::nonNull).toList()));
			BigDecimal max = perKg(avg(list.stream().map(MandiPrice::getMaxPrice).filter(Objects::nonNull).toList()));
			int marketCount = (int) list.stream().map(MandiPrice::getMarket).distinct().count();
			Vegetable v = match(e.getKey(), shop);
			if (v == null) {
				unmatched.add(e.getKey());
				continue;
			}
			BigDecimal our = ourPrices.get(v.getId());
			Integer pct = null;
			Flag flag;
			if (v.getBaseUnit() != UnitType.KG) {
				flag = Flag.NOT_PER_KG;
			} else if (our == null) {
				flag = Flag.NO_OUR_PRICE;
			} else {
				pct = our.subtract(modal).multiply(BigDecimal.valueOf(100)).divide(modal, 0, RoundingMode.HALF_UP).intValue();
				if (our.compareTo(modal.multiply(LOW_BELOW)) < 0) flag = Flag.BELOW_MANDI;
				else if (our.compareTo(modal.multiply(HIGH_ABOVE)) > 0) flag = Flag.HIGH;
				else flag = Flag.OK;
			}
			lines.add(new Line(e.getKey(), marketCount, min, modal, max, v.getId(), v.getNameEn(), v.getNameMr(),
					v.getNameHi(), v.getBaseUnit(), our, pct, flag));
		}
		lines.sort(Comparator.comparing((Line l) -> l.flag().ordinal()).thenComparing(Line::nameEn));
		return new Comparison(day, dates, markets, market, nearestHere != null ? nearestHere : nearest, missing,
				lines, unmatched);
	}

	/**
	 * The market as the file spells it, or null. An exact name wins; otherwise "APMC" does not count, because
	 * Agmarknet writes "Pune" where data.gov.in writes "APMC Pune". "APMC Pune(Moshi)" is another market.
	 */
	static String findMarket(String name, List<String> markets) {
		if (name == null) return null;
		for (String m : markets) if (m.equalsIgnoreCase(name.trim())) return m;
		String bare = bareMarket(name);
		for (String m : markets) if (!bare.isEmpty() && bareMarket(m).equals(bare)) return m;
		return null;
	}

	private static String bareMarket(String name) {
		return name.toLowerCase(Locale.ROOT).replaceAll("\\bapmc\\b", " ").replaceAll("[^a-z0-9]+", " ").trim();
	}

	/**
	 * Matches "Coriander(Leaves)", "Bhindi(Ladies Finger)" or "Tomato" to a shop vegetable by its English name,
	 * including the word in brackets on either side ("Fenugreek (Methi)" matches "Methi(Leaves)").
	 */
	public static Vegetable match(String commodity, List<Vegetable> shop) {
		Set<String> wanted = words(commodity);
		for (String w : List.copyOf(wanted)) {
			String alias = ALIASES.get(w);
			if (alias != null) wanted.add(alias);
		}
		for (Vegetable v : shop) {
			Set<String> have = words(v.getNameEn());
			for (String w : wanted) if (have.contains(w)) return v;
		}
		return null;
	}

	/**
	 * Mandi spellings (Agmarknet / data.gov.in) that differ from our shop names. Left: the mandi word after
	 * {@link #words}; right: a word in our shop's English name. Checked against the APMC Pune file of 24 Dec 2026.
	 */
	static final Map<String, String> ALIASES = Map.ofEntries(
			Map.entry("ladies finger", "okra"),
			Map.entry("bhindi", "okra"),
			Map.entry("cucumbar", "cucumber"),
			Map.entry("kheera", "cucumber"),
			Map.entry("raddish", "radish"),
			Map.entry("chilly capsicum", "capsicum"),
			Map.entry("onion green", "spring onion"),
			Map.entry("lime", "lemon"),
			Map.entry("guar", "cluster beans"),
			Map.entry("beans", "french beans"),
			Map.entry("peas wet", "green peas"),
			Map.entry("peas cod", "green peas"),
			Map.entry("sweet pumpkin", "pumpkin"),
			Map.entry("banana green", "raw banana"),
			Map.entry("coriander", "fresh coriander"),
			Map.entry("corriander leaves", "fresh coriander"),
			Map.entry("amaranthus", "amaranth"),
			Map.entry("ridgeguard", "ridge gourd"),
			Map.entry("ridge gourd", "ridge gourd"),
			Map.entry("snakeguard", "snake gourd"),
			Map.entry("little gourd", "ivy gourd"),
			Map.entry("kundru", "ivy gourd"),
			Map.entry("parval", "pointed gourd"));

	static Set<String> words(String name) {
		Set<String> out = new HashSet<>();
		if (name == null) return out;
		String n = name.toLowerCase(Locale.ROOT);
		out.add(clean(n));
		int open = n.indexOf('(');
		int close = n.indexOf(')', open + 1);
		if (open >= 0) {
			out.add(clean(n.substring(0, open)));
			if (close > open) out.add(clean(n.substring(open + 1, close)));
		}
		for (String part : n.split("/")) out.add(clean(part));
		out.remove("");
		out.remove("leaves");
		out.remove("green");
		return out;
	}

	private static String clean(String s) {
		return s.replaceAll("\\(.*?\\)", " ").replaceAll("[^a-z ]", " ").replaceAll("\\s+", " ").trim();
	}

	private static BigDecimal avg(List<BigDecimal> values) {
		if (values.isEmpty()) return null;
		return values.stream().reduce(BigDecimal.ZERO, BigDecimal::add)
				.divide(BigDecimal.valueOf(values.size()), 4, RoundingMode.HALF_UP);
	}

	private static BigDecimal perKg(BigDecimal perQuintal) {
		return perQuintal == null ? null : perQuintal.divide(QUINTAL_KG, 2, RoundingMode.HALF_UP);
	}

	private static String key(LocalDate d, String market, String commodity, String variety) {
		return d + "|" + market + "|" + commodity + "|" + (variety == null ? "" : variety);
	}
}
