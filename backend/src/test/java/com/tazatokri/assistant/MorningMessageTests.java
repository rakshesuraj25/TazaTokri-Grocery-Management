package com.tazatokri.assistant;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.RETURNS_DEEP_STUBS;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

import org.junit.jupiter.api.Test;
import org.springframework.security.access.prepost.PreAuthorize;

import com.tazatokri.catalog.UnitType;
import com.tazatokri.catalog.Vegetable;
import com.tazatokri.inventory.BuyListService;
import com.tazatokri.payment.PaymentRepository;
import com.tazatokri.pricing.VegetablePrice;
import com.tazatokri.pricing.VegetablePriceRepository;
import com.tazatokri.report.BusinessIntelligenceReport.ValuationLine;
import com.tazatokri.report.DaySummaryService;
import com.tazatokri.report.DaySummaryService.WarningCode;
import com.tazatokri.report.ReportService;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/** The 7 am message: numbers from the reports, sentences from the AI, and no sentence with a made-up number. */
class MorningMessageTests {

	private static final ObjectMapper JSON = new ObjectMapper();
	private static final Clock CLOCK = Clock.fixed(Instant.parse("2026-12-26T01:30:00Z"), ZoneId.of("Asia/Kolkata"));
	private static final LocalDate TODAY = LocalDate.of(2026, 12, 26);

	private final MorningMessageRepository messages = mock(MorningMessageRepository.class);
	private final AssistantModel model = mock(AssistantModel.class);

	private static BigDecimal d(String s) {
		return new BigDecimal(s);
	}

	private static ValuationLine stock(long id, String name, String qty, String cost) {
		return new ValuationLine(id, name, null, null, UnitType.KG, d(qty), cost == null ? null : d(cost), null);
	}

	private MorningMessageService service(boolean aiOn, String aiText) {
		BuyListService buyList = mock(BuyListService.class);
		var onion = new BuyListService.BuyListLine(1L, "Onion", "कांदा", "प्याज", "KG", d("2"), d("12"), d("10"), d("20"),
				TODAY, d("200"), false, null, false);
		var tomato = new BuyListService.BuyListLine(2L, "Tomato", "टोमॅटो", "टमाटर", "KG", d("0"), d("8"), d("8"), d("25"),
				TODAY, d("200"), true, null, false);
		when(buyList.tomorrow(1)).thenReturn(new BuyListService.BuyList(TODAY.plusDays(1), 1, 2, d("400"), 0,
				List.of(new BuyListService.SupplierGroup(5L, "Mandi", List.of(onion, tomato), d("400"))), 0, null, List.of(), null));
		DaySummaryService day = mock(DaySummaryService.class, RETURNS_DEEP_STUBS);
		when(day.today().warnings()).thenReturn(List.of(new DaySummaryService.Warning(WarningCode.SLOW_MOVERS, d("80"), 1L, TODAY,
				List.of(new DaySummaryService.Item(3L, "Methi", null, null, UnitType.BUNCH, d("8"), d("80"))))));
		ReportService reports = mock(ReportService.class, RETURNS_DEEP_STUBS);
		when(reports.intelligence(TODAY, TODAY).inventoryValuation().items()).thenReturn(List.of(stock(4, "Okra", "5", "50")));
		VegetablePriceRepository prices = mock(VegetablePriceRepository.class);
		Vegetable okra = new Vegetable();
		okra.setId(4L);
		VegetablePrice p = new VegetablePrice(okra, d("45"), null, null, null);
		when(prices.findAllCurrent()).thenReturn(List.of(p));
		PaymentRepository payments = mock(PaymentRepository.class);
		when(payments.sumPendingCashTotal()).thenReturn(d("1250.00"));
		when(messages.save(any())).thenAnswer(inv -> inv.getArgument(0));
		when(model.isConfigured()).thenReturn(true);
		when(model.names()).thenReturn(List.of("main"));
		if (aiText != null) {
			JsonNode reply = JSON.valueToTree(Map.of("candidates",
					List.of(Map.of("content", Map.of("parts", List.of(Map.of("text", aiText)))))));
			when(model.generate(anyString(), anyMap())).thenReturn(reply);
		}
		AssistantService assistant = new AssistantService(model, null, null, JSON, CLOCK, aiOn, 200, 100, 50, 20, "OWNER");
		return new MorningMessageService(messages, buyList, day, reports, prices, payments, assistant, model, JSON, CLOCK);
	}

	private MorningMessage written(MorningMessageService s) {
		MorningMessage[] saved = {null};
		when(messages.save(any())).thenAnswer(inv -> saved[0] = inv.getArgument(0));
		s.writeToday();
		return saved[0];
	}

	@Test
	void theNumbersAreTheReportsNumbers() {
		MorningMessageService.Facts f = service(false, null).facts();
		assertEquals(2, f.buyCount());
		assertEquals("Tomato", f.buy().getFirst().nameEn()); // urgent first
		assertEquals(d("400"), f.buyTotal());
		assertEquals("Methi", f.maySpoil().getFirst().nameEn());
		assertEquals(d("80"), f.spoilValue());
		assertEquals("Okra", f.belowCost().getFirst().nameEn());
		assertEquals(d("1250.00"), f.riderCash());
	}

	@Test
	void belowCostNeedsStockAPriceAndABuyingCost() {
		Map<Long, BigDecimal> prices = new HashMap<>(Map.of(1L, d("18"), 2L, d("30"), 3L, d("5"), 5L, d("1")));
		List<ValuationLine> stock = List.of(stock(1, "Onion", "4", "20"), stock(2, "Tomato", "4", "30"),
				stock(3, "Beans", "0", "50"), stock(4, "Yam", "4", "50"), stock(5, "Lemon", "4", null));
		assertEquals(List.of("Onion"), MorningMessageService.belowCost(stock, prices).stream()
				.map(MorningMessageService.PriceItem::nameEn).toList());
	}

	@Test
	void keepsTheSentencesWhoseNumbersAreAllOurs() {
		MorningMessage m = written(service(true,
				"{\"en\":\"Buy 8 kg Tomato first. Riders hold ₹1,250.\",\"mr\":\"टोमॅटो ८ किलो घ्या.\",\"hi\":\"टमाटर 9 किलो लें.\"}"));
		assertEquals("Buy 8 kg Tomato first. Riders hold ₹1,250.", m.getTextEn());
		assertEquals("टोमॅटो ८ किलो घ्या.", m.getTextMr());
		assertNull(m.getTextHi()); // 9 is not in the data
	}

	@Test
	void theNumbersAreKeptWhenTheAiFailsOrIsOff() {
		MorningMessage failed = written(service(true, "not json"));
		assertNull(failed.getTextEn());
		assertEquals(TODAY, failed.getMessageDate());
		MorningMessage off = written(service(false, null));
		assertNull(off.getTextEn());
		assertEquals(2, JSON.readValue(off.getFacts(), MorningMessageService.Facts.class).buyCount());
	}

	@Test
	void writesOncePerDay() {
		MorningMessage done = new MorningMessage();
		done.setTextEn("Done");
		MorningMessageService s = service(true, "{}");
		when(messages.findByMessageDate(TODAY)).thenReturn(Optional.of(done));
		s.writeToday();
		verify(model, never()).generate(anyString(), anyMap());
	}

	@Test
	void readsNumbersInAnyWayOfWriting() {
		assertEquals(Set.of("1250.5", "12"), MorningMessageService.numbers("₹1,250.50 and १२"));
	}

	@Test
	void onlyTheOwnerCanReadIt() throws NoSuchMethodException {
		assertEquals("hasRole('OWNER')",
				AssistantController.class.getMethod("morning", String.class).getAnnotation(PreAuthorize.class).value());
	}
}
