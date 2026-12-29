package com.tazatokri.assistant;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.security.access.prepost.PreAuthorize;

import com.tazatokri.catalog.UnitType;
import com.tazatokri.catalog.Vegetable;
import com.tazatokri.catalog.VegetableRepository;
import com.tazatokri.common.BadRequestException;
import com.tazatokri.inventory.MovementType;
import com.tazatokri.inventory.StockMovementRepository;
import com.tazatokri.mandi.MandiPrice;
import com.tazatokri.mandi.MandiPriceFetcher;
import com.tazatokri.mandi.MandiPriceRepository;
import com.tazatokri.pricing.PriceSource;
import com.tazatokri.pricing.PricingService;
import com.tazatokri.pricing.SeenPriceService;
import com.tazatokri.pricing.VegetablePrice;
import com.tazatokri.pricing.VegetablePriceRepository;
import com.tazatokri.purchase.PurchaseItem;
import com.tazatokri.purchase.PurchaseItemRepository;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/** Daily prices: our sum first, the AI only inside a safe range, and no price changes without the owner. */
class PriceSuggestionTests {

	private static final ObjectMapper JSON = new ObjectMapper();
	private static final Clock CLOCK = Clock.fixed(Instant.parse("2026-12-25T02:00:00Z"), ZoneId.of("Asia/Kolkata"));
	private static final LocalDate TODAY = LocalDate.of(2026, 12, 25);

	private final PriceSuggestionSettingsRepository settings = mock(PriceSuggestionSettingsRepository.class);
	private final PriceSuggestionDayRepository days = mock(PriceSuggestionDayRepository.class);
	private final MandiPriceRepository mandi = mock(MandiPriceRepository.class);
	private final MandiPriceFetcher fetcher = mock(MandiPriceFetcher.class);
	private final VegetableRepository vegetables = mock(VegetableRepository.class);
	private final VegetablePriceRepository prices = mock(VegetablePriceRepository.class);
	private final PurchaseItemRepository purchases = mock(PurchaseItemRepository.class);
	private final StockMovementRepository movements = mock(StockMovementRepository.class);
	private final PricingService pricing = mock(PricingService.class);
	private final AssistantModel model = mock(AssistantModel.class);

	private final Vegetable onion = veg(1, "Onion (Kanda)", UnitType.KG);
	private final Vegetable methi = veg(2, "Fenugreek (Methi)", UnitType.BUNCH);
	private PriceSuggestionDay saved;

	private static BigDecimal d(String s) {
		return new BigDecimal(s);
	}

	private static Vegetable veg(long id, String name, UnitType unit) {
		Vegetable v = new Vegetable();
		v.setId(id);
		v.setNameEn(name);
		v.setBaseUnit(unit);
		return v;
	}

	private static MandiPrice row(LocalDate day, String market, String commodity, String perQuintal) {
		MandiPrice p = new MandiPrice();
		p.setPriceDate(day);
		p.setMarket(market);
		p.setCommodity(commodity);
		p.setModalPrice(d(perQuintal));
		return p;
	}

	@BeforeEach
	void shop() {
		when(settings.findById(1L)).thenReturn(Optional.empty());
		when(days.findBySuggestionDate(TODAY)).thenAnswer(i -> Optional.ofNullable(saved));
		when(days.save(any())).thenAnswer(i -> saved = i.getArgument(0));
		when(vegetables.findSoldHere()).thenReturn(List.of(methi, onion));
		when(mandi.findDates()).thenReturn(List.of(TODAY.minusDays(1)));
		when(mandi.findByPriceDateIn(any())).thenReturn(List.of(row(TODAY.minusDays(1), "APMC Pune", "Onion", "1900"),
				row(TODAY.minusDays(1), "APMC Pune", "Methi(Leaves)", "1500")));
		when(prices.findAllCurrent()).thenReturn(List.of(new VegetablePrice(onion, d("80"), null, null, null)));
		when(model.isConfigured()).thenReturn(true);
		when(model.names()).thenReturn(List.of("main"));
	}

	private PriceSuggestionService service(boolean aiOn) {
		AssistantService assistant = new AssistantService(model, null, null, JSON, CLOCK, aiOn, 200, 100, 50, 20, "OWNER");
		return new PriceSuggestionService(settings, days, mandi, fetcher, vegetables, prices, purchases, movements, pricing,
				assistant, model, JSON, CLOCK, 3, d("5"), d("20"), d("1"), d("10"));
	}

	private PriceSuggestionService whereOthersAsk(String price, long vegetable) {
		SeenPriceService seen = mock(SeenPriceService.class);
		when(seen.current()).thenReturn(Map.of(vegetable, new SeenPriceService.Seen(vegetable, d(price), TODAY)));
		PriceSuggestionService service = service(false);
		service.setSeenPrices(seen);
		return service;
	}

	private void bought(Vegetable v, String cost, String quantity) {
		PurchaseItem item = mock(PurchaseItem.class);
		when(item.getVegetable()).thenReturn(v);
		when(item.getLineCost()).thenReturn(d(cost));
		when(item.getQuantity()).thenReturn(d(quantity));
		when(purchases.findCompletedSince(TODAY.minusDays(3))).thenReturn(List.of(item));
	}

	private void aiSays(String text) {
		JsonNode reply = JSON.valueToTree(Map.of("candidates",
				List.of(Map.of("content", Map.of("parts", List.of(Map.of("text", text)))))));
		doReturn(reply).when(model).generate(anyString(), anyMap()); // also replaces an earlier "busy" answer
	}

	@Test
	void worksOutThePriceFromTheCitysWholesalePrice() {
		var view = service(false).get();
		var line = view.lines().getFirst();
		// 19 a kg and 10 for the shop's own costs, 5% wastage, 20% margin: 29 / 0.95 / 0.80 = 38.2
		assertThat(line.suggested()).isEqualByComparingTo("39");
		assertThat(line.citySells()).isEqualByComparingTo("39");
		assertThat(line.citySeenOn()).isNull();
		assertThat(line.basis()).isEqualTo(PriceSuggestionService.Basis.CITY);
		assertThat(line.lowest()).isEqualByComparingTo("34");
		assertThat(line.highest()).isEqualByComparingTo("44");
		assertThat(line.changePercent()).isEqualTo(-51);
		assertThat(line.bigChange()).isTrue();
		assertThat(line.reason()).isEqualTo(PriceSuggestionService.Reason.ABOVE_USUAL);
		assertThat(view.aiAt()).isNull();
	}

	@Test
	void aMandiKiloPriceIsNeverUsedForABunch() {
		var view = service(false).get();
		assertThat(view.lines()).hasSize(1);
		assertThat(view.noCost()).extracting(PriceSuggestionService.NoCost::vegetableId).containsExactly(2L);
	}

	@Test
	void whatWeReallyPaidComesBeforeTheMandi() {
		PurchaseItem item = mock(PurchaseItem.class);
		when(item.getVegetable()).thenReturn(onion);
		when(item.getLineCost()).thenReturn(d("280"));
		when(item.getTransportShare()).thenReturn(d("20"));
		when(item.getQuantity()).thenReturn(d("10"));
		when(purchases.findCompletedSince(TODAY.minusDays(3))).thenReturn(List.of(item));
		var line = service(false).get().lines().getFirst();
		assertThat(line.basis()).isEqualTo(PriceSuggestionService.Basis.PURCHASE);
		assertThat(line.cost()).isEqualByComparingTo("30");
		assertThat(line.suggested()).isEqualByComparingTo("40"); // 30 / 0.95 / 0.80 = 39.47, above the usual 39 in the city
	}

	@Test
	void theOwnersCityMarginAndExtraCostAreUsed() {
		PriceSuggestionSettings s = new PriceSuggestionSettings();
		s.setCity("Pune");
		s.setMarginPercent(d("40"));
		s.setExtraPerKg(d("6"));
		when(settings.findById(1L)).thenReturn(Optional.of(s));
		assertThat(service(false).get().lines().getFirst().suggested()).isEqualByComparingTo("44"); // 25 / 0.95 / 0.60 = 43.9
	}

	@Test
	void theAiMovesThePriceInsideTheRange() {
		aiSays("{\"prices\":[{\"id\":1,\"price\":36,\"reason\":\"ABOVE_USUAL\"}]}");
		var view = service(true).askAi();
		assertThat(view.lines().getFirst().suggested()).isEqualByComparingTo("36");
		assertThat(view.lines().getFirst().byAi()).isTrue();
		assertThat(view.aiAt()).isNotNull();
		verify(pricing, never()).setPrice(any(), any(), any(), any(), any());
	}

	@Test
	void aPriceOutsideTheRangeOrAnUntrueReasonIsNotShown() {
		for (String bad : List.of("{\"id\":1,\"price\":25,\"reason\":\"ABOVE_USUAL\"}", "{\"id\":1,\"price\":90,\"reason\":\"ABOVE_USUAL\"}",
				"{\"id\":1,\"price\":38,\"reason\":\"SELLING_FAST\"}")) {
			aiSays("{\"prices\":[" + bad + "]}");
			var line = service(true).askAi().lines().getFirst();
			assertThat(line.suggested()).as(bad).isEqualByComparingTo("39");
			assertThat(line.byAi()).isFalse();
		}
	}

	@Test
	void anotherCityOrMarginNeedsANewAiAnswer() {
		aiSays("{\"prices\":[{\"id\":1,\"price\":36,\"reason\":\"ABOVE_USUAL\"}]}");
		var service = service(true);
		service.askAi();
		PriceSuggestionSettings s = new PriceSuggestionSettings();
		s.setCity("Pune");
		s.setMarginPercent(d("25"));
		s.setExtraPerKg(d("0"));
		when(settings.findById(1L)).thenReturn(Optional.of(s));
		assertThat(service.get().aiAt()).isNull();
		assertThat(service.get().lines().getFirst().byAi()).isFalse();
	}

	@Test
	void theAiGetsShopNumbersOnly() {
		aiSays("{\"prices\":[{\"id\":1,\"price\":25,\"reason\":\"ABOVE_USUAL\"}]}");
		service(true).askAi();
		@SuppressWarnings("unchecked")
		ArgumentCaptor<Map<String, Object>> sent = ArgumentCaptor.forClass(Map.class);
		verify(model).generate(anyString(), sent.capture());
		assertThat(JSON.writeValueAsString(sent.getValue())).contains("Onion").doesNotContain("phone", "supplier", "customer");
	}

	@Test
	void sellingFastAndSlowComeFromRealSales() {
		StockMovementRepository.VegetableQty stock = mock(StockMovementRepository.VegetableQty.class);
		when(stock.getVegetableId()).thenReturn(1L);
		when(stock.getQty()).thenReturn(d("5"));
		when(movements.stockForVegetables(any())).thenReturn(List.of(stock));
		assertThat(service(false).get().lines().getFirst().facts()).contains(PriceSuggestionService.Reason.SLOW);

		StockMovementRepository.VegetableTypeQty sale = mock(StockMovementRepository.VegetableTypeQty.class);
		when(sale.getVegetableId()).thenReturn(1L);
		when(sale.getType()).thenReturn(MovementType.SHOP_SALE);
		when(sale.getQty()).thenReturn(d("-70"));
		when(movements.movementsForVegetablesBetween(any(), any(), any())).thenReturn(List.of(sale));
		assertThat(service(false).get().lines().getFirst().facts()).contains(PriceSuggestionService.Reason.SELLING_FAST)
				.doesNotContain(PriceSuggestionService.Reason.SLOW);
	}

	@Test
	void applySetsExactlyThePricesTheOwnerTicked() {
		assertThat(service(false).apply(List.of(new PriceSuggestionService.PriceToApply(1L, d("27.00"), null)), "owner")).isEqualTo(1);
		verify(pricing).setPrice(eq(1L), eq(d("27.00")), anyString(), eq(PriceSource.SUGGESTED), eq("owner"));
		for (var bad : List.of(List.<PriceSuggestionService.PriceToApply>of(),
				List.of(new PriceSuggestionService.PriceToApply(1L, d("0"), null)),
				List.of(new PriceSuggestionService.PriceToApply(1L, d("5"), null), new PriceSuggestionService.PriceToApply(1L, d("6"), null))))
			assertThatThrownBy(() -> service(false).apply(bad, "owner")).isInstanceOf(BadRequestException.class);
	}

	@Test
	void aPriceChosenByHandIsNotCalledASuggestion() {
		service(false).apply(List.of(new PriceSuggestionService.PriceToApply(1L, d("31.00"), true)), "owner");
		verify(pricing).setPrice(1L, d("31.00"), "Easy entry", PriceSource.MANUAL, "owner");
	}

	@Test
	void theMorningJobNeverChangesAPriceAndSurvivesABusyAi() {
		when(fetcher.isConfigured()).thenReturn(true);
		when(fetcher.fetch()).thenThrow(new BadRequestException("busy"));
		when(model.generate(anyString(), anyMap())).thenThrow(new RuntimeException("busy"));
		service(true).prepareToday();
		assertThat(saved).isNull();
		aiSays("{\"prices\":[{\"id\":1,\"price\":25,\"reason\":\"ABOVE_USUAL\"}]}");
		service(true).prepareToday();
		assertThat(saved).isNotNull();
		verify(pricing, never()).setPrice(any(), any(), any(), any(), any());
	}

	@Test
	void aCheapVegetableIsNotSuggestedFarBelowTheCity() {
		when(mandi.findByPriceDateIn(any())).thenReturn(List.of(row(TODAY.minusDays(1), "APMC Pune", "Onion", "817")));
		// Before, 8.17 a kg gave a price of 11: nothing for transport, bags and rent.
		assertThat(service(false).get().lines().getFirst().suggested()).isEqualByComparingTo("24");
	}

	@Test
	void aLowerMarginDoesNotPullThePriceBelowTheCity() {
		PriceSuggestionSettings s = new PriceSuggestionSettings();
		s.setCity("Pune");
		s.setMarginPercent(d("5"));
		s.setExtraPerKg(d("0"));
		when(settings.findById(1L)).thenReturn(Optional.of(s));
		assertThat(service(false).get().lines().getFirst().suggested()).isEqualByComparingTo("39");
	}

	@Test
	void whatOtherShopsAskCountsMoreThanOurOwnSum() {
		for (String price : List.of("30", "52")) {
			var line = whereOthersAsk(price, 1).get().lines().getFirst();
			assertThat(line.suggested()).isEqualByComparingTo(price);
			assertThat(line.citySells()).isEqualByComparingTo(price);
			assertThat(line.citySeenOn()).isEqualTo(TODAY);
		}
	}

	@Test
	void theSuggestionIsNeverBelowCostEvenWhenOthersAreCheaper() {
		bought(onion, "300", "10");
		// 30 paid, with 5% wastage 31.58
		assertThat(whereOthersAsk("20", 1).get().lines().getFirst().suggested()).isEqualByComparingTo("32");
	}

	@Test
	void aBunchGetsASuggestionFromWhatOthersAsk() {
		var view = whereOthersAsk("18", 2).get();
		var line = view.lines().stream().filter(l -> l.vegetableId() == 2L).findFirst().orElseThrow();
		assertThat(line.basis()).isEqualTo(PriceSuggestionService.Basis.SEEN);
		assertThat(line.cost()).isNull();
		assertThat(line.suggested()).isEqualByComparingTo("18");
		assertThat(view.noCost()).isEmpty();
	}

	@Test
	void theCostOfABunchIsNotMixedWithACostPerKilo() {
		bought(methi, "80", "10");
		var line = service(false).get().lines().stream().filter(l -> l.vegetableId() == 2L).findFirst().orElseThrow();
		assertThat(line.suggested()).isEqualByComparingTo("11"); // 8 / 0.95 / 0.80 = 10.5
		assertThat(line.citySells()).isNull();
	}

	@Test
	void aPriceFarBelowTheCityIsPointedOut() {
		when(prices.findAllCurrent()).thenReturn(List.of(new VegetablePrice(onion, d("25"), null, null, null)));
		assertThat(service(false).get().lines().getFirst().reason()).isEqualTo(PriceSuggestionService.Reason.BELOW_CITY);
	}

	@Test
	void onlyTheOwnerMayUseIt() {
		assertThat(PriceSuggestionController.class.getAnnotation(PreAuthorize.class).value()).isEqualTo("hasRole('OWNER')");
	}
}
