package com.tazatokri.assistant;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import com.tazatokri.assistant.AssistantTools.FormLine;
import com.tazatokri.assistant.AssistantTools.PurchaseForm;
import com.tazatokri.assistant.AssistantTools.PurchaseForms;
import com.tazatokri.catalog.Vegetable;
import com.tazatokri.catalog.VegetableRepository;
import com.tazatokri.catalog.VegetableWords;
import com.tazatokri.pricing.VegetablePrice;
import com.tazatokri.pricing.VegetablePriceRepository;
import com.tazatokri.purchase.Supplier;
import com.tazatokri.purchase.SupplierService;

/**
 * Lists the assistant fills in from a sentence: new prices ("all leafy vegetables 5 rupees more") and stock that came
 * ("three sacks of onions, 50 kg each, at 18"). The AI only says what was meant; the names are matched and the sums
 * are made here. Nothing is saved: a person checks the list and presses Save.
 */
@Component
public class AssistantForms {

	/** One vegetable with its price now (null: none yet) and the new one. */
	public record PriceLine(Long vegetableId, String name, String unit, BigDecimal now, BigDecimal price) {}

	/** {@code leftOut}: what could not be filled in, with the reason, so the AI can say so. */
	public record PriceForm(List<PriceLine> prices, List<String> leftOut, String note) {}

	private static final int MAX_ITEMS = 100;
	private static final BigDecimal HUNDRED = BigDecimal.valueOf(100);
	private static final BigDecimal MAX_PRICE = BigDecimal.valueOf(99_999);
	private static final BigDecimal MAX_QUANTITY = BigDecimal.valueOf(100_000);

	private final VegetableRepository vegetables;
	private final VegetablePriceRepository prices;
	private final SupplierService suppliers;
	/** Asked for only when it is needed: the suggestions themselves use the assistant. */
	private final ObjectProvider<PriceSuggestionService> suggestions;

	public AssistantForms(VegetableRepository vegetables, VegetablePriceRepository prices, SupplierService suppliers,
			ObjectProvider<PriceSuggestionService> suggestions) {
		this.vegetables = vegetables;
		this.prices = prices;
		this.suppliers = suppliers;
		this.suggestions = suggestions;
	}

	@Transactional(readOnly = true)
	public PriceForm prices(List<Map<String, Object>> items) {
		List<Vegetable> shop = vegetables.findSoldHere();
		List<Vegetable> all = vegetables.findByActiveTrueOrderByNameEnAsc();
		Map<Long, BigDecimal> now = new HashMap<>();
		for (VegetablePrice p : prices.findAllCurrent()) now.put(p.getVegetable().getId(), p.getPricePerUnit());
		Map<Long, BigDecimal> suggested = null;
		Map<Long, PriceLine> lines = new LinkedHashMap<>();
		List<String> leftOut = new ArrayList<>();

		for (Map<String, Object> item : items.stream().limit(MAX_ITEMS).toList()) {
			String who = text(item, "who");
			List<Vegetable> meant = meant(who, shop, all, now);
			if (meant.isEmpty()) {
				leftOut.add(who + ": not found in the shop's list");
				continue;
			}
			boolean wantsSuggestion = Boolean.parseBoolean(String.valueOf(item.get("suggested")));
			if (wantsSuggestion && suggested == null) suggested = suggestedPrices();
			for (Vegetable v : meant) {
				BigDecimal current = now.get(v.getId());
				BigDecimal price = wantsSuggestion ? suggested.get(v.getId()) : priceFor(item, current);
				if (price == null) {
					leftOut.add(v.getNameEn() + (wantsSuggestion ? ": no suggestion, its buying price is not known"
							: current == null ? ": has no price yet, so say its new price in rupees" : ": no new price was given"));
				} else if (price.signum() <= 0 || price.compareTo(MAX_PRICE) > 0) {
					leftOut.add(v.getNameEn() + ": " + price.toPlainString() + " is not a possible price");
				} else if (current != null && current.compareTo(price) == 0) {
					leftOut.add(v.getNameEn() + ": already has this price");
				} else {
					lines.put(v.getId(), new PriceLine(v.getId(), v.getNameEn(), v.getBaseUnit().name(), current,
							price.setScale(2, RoundingMode.HALF_UP)));
				}
			}
		}
		return new PriceForm(List.copyOf(lines.values()), leftOut, lines.isEmpty()
				? "No price was filled in."
				: "Filled in but NOT saved. The person must check the list with the button and press Save.");
	}

	/** Stock that came, as one purchase form. Rates that were not said stay empty. */
	@Transactional(readOnly = true)
	public PurchaseForms stock(List<Map<String, Object>> items, String supplier) {
		List<Vegetable> all = vegetables.findByActiveTrueOrderByNameEnAsc();
		Map<Long, FormLine> lines = new LinkedHashMap<>();
		List<String> leftOut = new ArrayList<>();
		for (Map<String, Object> item : items.stream().limit(MAX_ITEMS).toList()) {
			String who = text(item, "name");
			Vegetable v = named(who, all);
			BigDecimal quantity = decimal(item, "quantity");
			if (v == null || quantity == null || quantity.signum() <= 0 || quantity.compareTo(MAX_QUANTITY) > 0) {
				leftOut.add(who + (v == null ? ": not found in the shop's list" : ": the amount is missing"));
				continue;
			}
			BigDecimal rate = decimal(item, "rate");
			BigDecimal total = decimal(item, "total");
			if (rate == null && total != null) rate = total.divide(quantity, 2, RoundingMode.HALF_UP);
			if (rate != null && (rate.signum() <= 0 || rate.compareTo(MAX_PRICE) > 0)) rate = null;
			lines.put(v.getId(), new FormLine(v.getId(), v.getNameEn(), v.getBaseUnit().name(),
					quantity.setScale(3, RoundingMode.HALF_UP), rate == null ? null : rate.setScale(2, RoundingMode.HALF_UP)));
		}
		if (lines.isEmpty()) return new PurchaseForms(0, List.of(), "No form was filled in. " + String.join("; ", leftOut));

		Supplier from = supplier(supplier);
		BigDecimal sum = lines.values().stream().filter(l -> l.rate() != null).map(l -> l.quantity().multiply(l.rate()))
				.reduce(BigDecimal.ZERO, BigDecimal::add).setScale(2, RoundingMode.HALF_UP);
		return new PurchaseForms(0, List.of(new PurchaseForm(from == null ? null : from.getId(),
				from == null ? null : from.getName(), List.copyOf(lines.values()), sum)),
				"Filled in but NOT saved. The person must open the form, check it and press Save."
						+ (leftOut.isEmpty() ? "" : " Left out: " + String.join("; ", leftOut)));
	}

	/** One vegetable, ALL, NO_PRICE, or every vegetable of a category such as "leafy". */
	private static List<Vegetable> meant(String who, List<Vegetable> shop, List<Vegetable> all, Map<Long, BigDecimal> now) {
		if (who == null || who.isBlank()) return List.of();
		if (who.equalsIgnoreCase("ALL")) return shop.stream().filter(v -> now.containsKey(v.getId())).toList();
		if (who.equalsIgnoreCase("NO_PRICE")) return shop.stream().filter(v -> !now.containsKey(v.getId())).toList();
		Vegetable one = named(who, all);
		if (one != null) return List.of(one);
		String category = who.toLowerCase(Locale.ROOT).trim();
		return shop.stream().filter(v -> v.getCategory() != null && now.containsKey(v.getId())
				&& v.getCategory().getName().toLowerCase(Locale.ROOT).contains(category)).toList();
	}

	private static Vegetable named(String who, List<Vegetable> all) {
		if (who == null || who.isBlank()) return null;
		Vegetable exact = VegetableWords.find(who, all);
		// A word we know that the shop does not sell must not become the vegetable that sounds nearest.
		if (exact != null || VegetableWords.known(who)) return exact;
		return VegetableWords.clearWinner(VegetableWords.closest(who, all, 3));
	}

	/** The new price in rupees, or the price now moved by rupees or by a percentage, to a whole rupee. */
	private static BigDecimal priceFor(Map<String, Object> item, BigDecimal current) {
		BigDecimal price = decimal(item, "price");
		if (price != null && price.signum() != 0) return price;
		if (current == null) return null;
		BigDecimal change = decimal(item, "change");
		if (change != null && change.signum() != 0) return current.add(change);
		BigDecimal percent = decimal(item, "percent");
		if (percent == null || percent.signum() == 0) return null;
		return current.add(current.multiply(percent).divide(HUNDRED, 4, RoundingMode.HALF_UP))
				.setScale(0, RoundingMode.HALF_UP);
	}

	private Map<Long, BigDecimal> suggestedPrices() {
		PriceSuggestionService service = suggestions.getIfAvailable();
		Map<Long, BigDecimal> out = new HashMap<>();
		if (service != null) service.get().lines().forEach(l -> out.put(l.vegetableId(), l.suggested()));
		return out;
	}

	private Supplier supplier(String name) {
		if (name == null || name.isBlank()) return null;
		String wanted = name.toLowerCase(Locale.ROOT).trim();
		List<Supplier> found = suppliers.listBasic(true).stream()
				.filter(s -> s.getName().toLowerCase(Locale.ROOT).contains(wanted)).toList();
		return found.size() == 1 ? found.getFirst() : null;
	}

	private static String text(Map<String, Object> item, String key) {
		Object v = item == null ? null : item.get(key);
		return v == null ? "" : v.toString().trim();
	}

	private static BigDecimal decimal(Map<String, Object> item, String key) {
		String v = text(item, key);
		try {
			return v.isEmpty() ? null : new BigDecimal(v);
		} catch (NumberFormatException e) {
			return null;
		}
	}
}
