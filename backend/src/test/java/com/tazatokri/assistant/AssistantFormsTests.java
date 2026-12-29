package com.tazatokri.assistant;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.ObjectProvider;

import com.tazatokri.assistant.AssistantForms.PriceForm;
import com.tazatokri.catalog.Category;
import com.tazatokri.catalog.UnitType;
import com.tazatokri.catalog.Vegetable;
import com.tazatokri.catalog.VegetableRepository;
import com.tazatokri.pricing.VegetablePrice;
import com.tazatokri.pricing.VegetablePriceRepository;
import com.tazatokri.purchase.Supplier;
import com.tazatokri.purchase.SupplierService;

/** The lists the AI fills in: the names and the sums are ours, and nothing here can save. */
class AssistantFormsTests {

	private final VegetableRepository vegetables = mock(VegetableRepository.class);
	private final VegetablePriceRepository prices = mock(VegetablePriceRepository.class);
	private final SupplierService suppliers = mock(SupplierService.class);
	private final PriceSuggestionService suggestions = mock(PriceSuggestionService.class);
	private AssistantForms forms;

	private static BigDecimal d(String v) {
		return new BigDecimal(v);
	}

	private static Vegetable veg(long id, String en, String mr, String category, UnitType unit) {
		Category c = new Category();
		c.setName(category);
		Vegetable v = new Vegetable();
		v.setId(id);
		v.setNameEn(en);
		v.setNameMr(mr);
		v.setCategory(c);
		v.setBaseUnit(unit);
		return v;
	}

	@BeforeEach
	@SuppressWarnings("unchecked")
	void aSmallShop() {
		Vegetable onion = veg(1, "Onion", "कांदा", "Roots & Tubers", UnitType.KG);
		Vegetable spinach = veg(2, "Spinach (Palak)", "पालक", "Leafy Greens", UnitType.BUNCH);
		Vegetable methi = veg(3, "Fenugreek (Methi)", "मेथी", "Leafy Greens", UnitType.BUNCH);
		Vegetable tomato = veg(4, "Tomato", "टोमॅटो", "Everyday Vegetables", UnitType.KG);
		Vegetable parval = veg(5, "Pointed Gourd", "परवल", "Everyday Vegetables", UnitType.KG);
		// The tomatoes are in the shop without a price; pointed gourd is only a name on the list.
		when(vegetables.findSoldHere()).thenReturn(List.of(onion, spinach, methi, tomato));
		when(vegetables.findByActiveTrueOrderByNameEnAsc()).thenReturn(List.of(methi, onion, parval, spinach, tomato));
		when(prices.findAllCurrent()).thenReturn(List.of(new VegetablePrice(onion, d("30.00"), null, null, null),
				new VegetablePrice(spinach, d("20.00"), null, null, null), new VegetablePrice(methi, d("25.00"), null, null, null)));
		ObjectProvider<PriceSuggestionService> provider = mock(ObjectProvider.class);
		when(provider.getIfAvailable()).thenReturn(suggestions);
		forms = new AssistantForms(vegetables, prices, suppliers, provider);
	}

	private static List<String> short_(PriceForm form) {
		return form.prices().stream().map(l -> l.vegetableId() + ": " + l.now() + " -> " + l.price()).toList();
	}

	@Test
	void readsANewPriceInAnyLanguageAndMovesAWholeGroup() {
		assertThat(short_(forms.prices(List.of(Map.of("who", "कांदा", "price", 34), Map.of("who", "leafy", "change", 5)))))
				.containsExactly("1: 30.00 -> 34.00", "2: 20.00 -> 25.00", "3: 25.00 -> 30.00");
		assertThat(short_(forms.prices(List.of(Map.of("who", "ALL", "percent", -10)))))
				.containsExactly("1: 30.00 -> 27.00", "2: 20.00 -> 18.00", "3: 25.00 -> 23.00");
		assertThat(forms.prices(List.of(Map.of("who", "kanda", "price", "32.50"))).note()).contains("NOT saved");
	}

	@Test
	void saysWhatItLeavesOutInsteadOfGuessing() {
		PriceForm form = forms.prices(List.of(Map.of("who", "hara pyaz", "price", 20), Map.of("who", "tomato", "change", 5),
				Map.of("who", "onion", "price", 30), Map.of("who", "methi", "change", -40)));
		assertThat(form.prices()).isEmpty();
		assertThat(form.leftOut()).hasSize(4).anyMatch(s -> s.startsWith("hara pyaz: not found"))
				.anyMatch(s -> s.startsWith("Tomato: has no price yet")).anyMatch(s -> s.startsWith("Onion: already"))
				.anyMatch(s -> s.contains("-15.00 is not a possible price"));
		assertThat(form.note()).isEqualTo("No price was filled in.");
	}

	@Test
	void usesTheAppsOwnSuggestionsForWhatHasNoPrice() {
		var line = new PriceSuggestionService.Line(4L, "Tomato", null, null, UnitType.KG, PriceSuggestionService.Basis.PURCHASE,
				d("20"), null, null, null, null, d("22"), d("30"), d("27.00"), null, false,
				PriceSuggestionService.Reason.NO_PRICE, false, java.util.Set.of(), d("5"), d("0"), d("5"), null,
				null, null);
		when(suggestions.get()).thenReturn(new PriceSuggestionService.View(null, null, List.of(), null, false, false, true, null,
				List.of(line), List.of()));
		assertThat(short_(forms.prices(List.of(Map.of("who", "NO_PRICE", "suggested", true))))).containsExactly("4: null -> 27.00");
		assertThat(forms.prices(List.of(Map.of("who", "onion", "suggested", true))).leftOut().getFirst()).contains("no suggestion");
	}

	@Test
	void fillsInTheStockThatCameWithItsSupplier() {
		Supplier farm = new Supplier();
		farm.setId(9L);
		farm.setName("Shri Ganesh Traders");
		when(suppliers.listBasic(true)).thenReturn(List.of(farm));
		var filled = forms.stock(List.of(Map.of("name", "kanda", "quantity", 150, "rate", 18),
				Map.of("name", "टोमॅटो", "quantity", 25, "total", 800), Map.of("name", "parval", "quantity", 10),
				Map.of("name", "dragon fruit", "quantity", 5), Map.of("name", "methi")), "ganesh");
		var form = filled.forms().getFirst();
		assertThat(form.supplierId()).isEqualTo(9L);
		assertThat(form.items()).extracting(l -> l.vegetableId() + ": " + l.quantity() + " @ " + l.rate())
				.containsExactly("1: 150.000 @ 18.00", "4: 25.000 @ 32.00", "5: 10.000 @ null");
		assertThat(form.estimatedTotal()).isEqualByComparingTo("3500");
		assertThat(filled.note()).contains("NOT saved", "dragon fruit: not found", "methi: the amount is missing");
	}

	@Test
	void anUnclearSupplierStaysOpen() {
		Supplier one = new Supplier();
		one.setName("Market One");
		Supplier two = new Supplier();
		two.setName("Market Two");
		when(suppliers.listBasic(true)).thenReturn(List.of(one, two));
		assertThat(forms.stock(List.of(Map.of("name", "onion", "quantity", 5)), "market").forms().getFirst().supplierId()).isNull();
		assertThat(forms.stock(List.of(), null).forms()).isEmpty();
	}
}
