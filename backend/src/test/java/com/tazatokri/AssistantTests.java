package com.tazatokri;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.security.access.prepost.PreAuthorize;

import com.tazatokri.ai.AiModelException;
import com.tazatokri.ai.AiModelException.Reason;
import com.tazatokri.ai.CustomerListService;
import com.tazatokri.assistant.AssistantController;
import com.tazatokri.assistant.AssistantLog;
import com.tazatokri.assistant.AssistantLogRepository;
import com.tazatokri.assistant.AssistantModel;
import com.tazatokri.assistant.AssistantService;
import com.tazatokri.assistant.AssistantTools;
import com.tazatokri.assistant.AssistantTools.Caller;
import com.tazatokri.assistant.GuideService;
import com.tazatokri.inventory.BuyListService;
import com.tazatokri.mandi.MandiPrice;
import com.tazatokri.catalog.UnitType;
import com.tazatokri.common.BadRequestException;
import com.tazatokri.report.MissedSalesService;
import com.tazatokri.report.VegetableProfit;
import com.tazatokri.user.Role;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/** Phase 5.7–5.11: the AI assistant. The AI is faked; these check roles, privacy, limits and the tool loop. */
class AssistantTests {

	private static final Clock CLOCK = Clock.fixed(Instant.parse("2026-12-23T06:00:00Z"), ZoneId.of("Asia/Kolkata"));
	private static final ObjectMapper JSON = new ObjectMapper();
	private static final Caller CUSTOMER = new Caller(7L, "9000000001", Role.CUSTOMER);
	private static final Caller OWNER = new Caller(1L, "9000000009", Role.OWNER);

	private static JsonNode reply(String json) {
		return JSON.readTree(json);
	}

	private static JsonNode text(String t) {
		return reply("{\"candidates\":[{\"content\":{\"role\":\"model\",\"parts\":[{\"text\":\"" + t + "\"}]}}]}");
	}

	private static JsonNode call(String name, String args) {
		return reply("{\"candidates\":[{\"content\":{\"role\":\"model\",\"parts\":[{\"functionCall\":{\"name\":\"" + name
				+ "\",\"args\":" + args + "}}]}}]}");
	}

	private record Setup(AssistantService service, AssistantModel model, AssistantTools tools, AssistantLogRepository logs,
			List<Map<String, Object>> requests) {}

	private static Setup setup(boolean enabled, long usedToday, JsonNode... replies) {
		return setup("OWNER,STAFF,DELIVERY,CUSTOMER", enabled, usedToday, replies);
	}

	@SuppressWarnings("unchecked")
	private static Setup setup(String roles, boolean enabled, long usedToday, JsonNode... replies) {
		AssistantModel model = mock(AssistantModel.class);
		AssistantTools tools = mock(AssistantTools.class);
		AssistantLogRepository logs = mock(AssistantLogRepository.class);
		when(model.isConfigured()).thenReturn(true);
		when(model.names()).thenReturn(List.of("main", "backup"));
		List<Map<String, Object>> requests = new ArrayList<>();
		int[] i = {0};
		when(model.generate(anyString(), anyMap())).thenAnswer(inv -> {
			requests.add(JSON.convertValue(JSON.valueToTree(inv.getArgument(1)), Map.class));
			return replies[Math.min(i[0]++, replies.length - 1)];
		});
		when(logs.countByUserIdAndOkTrueAndCreatedAtAfter(any(), any())).thenReturn(usedToday);
		AssistantService s = new AssistantService(model, tools, logs, JSON, CLOCK, enabled, 200, 100, 50, 20, roles);
		return new Setup(s, model, tools, logs, requests);
	}

	@Test
	void eachRoleOnlyGetsItsOwnTools() {
		List<String> customer = AssistantTools.forRole(Role.CUSTOMER).stream().map(AssistantTools.Tool::name).toList();
		assertTrue(customer.containsAll(List.of("my_orders", "read_shopping_list", "prices_today", "shop_rules")));
		assertFalse(customer.contains("today_summary"));
		assertFalse(customer.contains("orders_today"));
		List<String> rider = AssistantTools.forRole(Role.DELIVERY).stream().map(AssistantTools.Tool::name).toList();
		assertTrue(rider.contains("my_deliveries"));
		assertFalse(rider.contains("stock_levels"));
		List<String> staff = AssistantTools.forRole(Role.STAFF).stream().map(AssistantTools.Tool::name).toList();
		assertTrue(staff.containsAll(List.of("stock_levels", "orders_today")));
		assertFalse(staff.contains("vegetable_profit")); // money reports stay with the owner
		assertFalse(staff.contains("my_orders"));
	}

	@Test
	void aToolOutsideTheCallersRoleIsRefusedEvenIfTheAiAsksForIt() {
		AssistantTools tools = new AssistantTools(null, null, null, null, null, null, null, null, null, null, null, null,
				null, null, null, null, CLOCK);
		assertEquals(Map.of("error", "not allowed for this user"), tools.run("today_summary", Map.of(), CUSTOMER));
		assertEquals(Map.of("error", "not allowed for this user"), tools.run("my_orders", Map.of(), OWNER));
		assertEquals(Map.of("error", "unknown tool"), tools.run("delete_everything", Map.of(), OWNER));
	}

	/** What the AI gets back from the mandi_prices tool when the shop's nearest mandi is APMC Pune. */
	private static JsonNode mandiPrices(Map<String, Object> args, MandiPrice... file) {
		AssistantTools tools = new AssistantTools(null, null, null, null, null, null, null,
				MandiPriceTests.service("APMC Pune", file), null, null, null, null, null, null, null, null, CLOCK);
		return JSON.valueToTree(tools.run("mandi_prices", args, OWNER));
	}

	private static String tomatoPerKg(JsonNode result) {
		return result.path("lines").path(0).path("mandiModalPerKg").decimalValue().toPlainString();
	}

	@Test
	void mandiPricesUseTheNearestMarketUnlessAnotherIsAskedForAndSayWhichOne() {
		JsonNode nearest = mandiPrices(Map.of(), MandiPriceTests.STATE);
		assertEquals("APMC Pune", nearest.path("pricesFrom").asText());
		assertEquals("20.00", tomatoPerKg(nearest));
		assertFalse(nearest.has("note"));

		JsonNode asked = mandiPrices(Map.of("market", "Kolhapur"), MandiPriceTests.STATE);
		assertEquals("APMC Kolhapur", asked.path("pricesFrom").asText());
		assertEquals("40.00", tomatoPerKg(asked));

		JsonNode all = mandiPrices(Map.of("market", "all"), MandiPriceTests.STATE);
		assertEquals("average of 3 markets", all.path("pricesFrom").asText());
		assertEquals("30.00", tomatoPerKg(all));
	}

	@Test
	void mandiPricesSayWhenAMarketIsNotInTheFile() {
		JsonNode withoutPune = mandiPrices(Map.of(), MandiPriceTests.row("APMC Kolhapur", "Tomato", "4000"));
		assertEquals("average of 1 markets", withoutPune.path("pricesFrom").asText());
		assertEquals("APMC Pune has no prices on this day", withoutPune.path("note").asText());

		JsonNode unknown = mandiPrices(Map.of("market", "APMC Nagpur"), MandiPriceTests.STATE);
		assertTrue(unknown.path("error").asText().startsWith("no saved prices for that market"));
		assertEquals(3, unknown.path("markets").size());

		assertEquals("no mandi price file has been loaded yet", mandiPrices(Map.of()).path("note").asText());
	}

	@Test
	void runsTheToolTheAiAsksForAndReturnsItsAnswer() {
		Setup s = setup(true, 0, call("prices_today", "{}"), text("Tomato is ₹40 per kg today."));
		when(s.tools().run(eq("prices_today"), anyMap(), eq(CUSTOMER))).thenReturn(Map.of("vegetables", List.of(Map.of("name", "Tomato", "price", 40))));

		AssistantService.Answer a = s.service().ask(CUSTOMER, "Tomato price?", List.of(), "en");

		assertEquals("Tomato is ₹40 per kg today.", a.text());
		assertEquals(List.of("prices_today"), a.tools());
		assertEquals(19, a.remainingToday());
		assertEquals(2, s.requests().size());
		// The customer's request offered only customer tools.
		String firstRequest = s.requests().get(0).toString();
		assertTrue(firstRequest.contains("my_orders"));
		assertFalse(firstRequest.contains("today_summary"));
		// The tool's data went back to the AI.
		assertTrue(s.requests().get(1).toString().contains("functionResponse"));
		ArgumentCaptor<AssistantLog> log = ArgumentCaptor.forClass(AssistantLog.class);
		verify(s.logs()).save(log.capture());
		assertTrue(log.getValue().isOk());
		assertEquals("prices_today", log.getValue().getTools());
		assertEquals("CUSTOMER", log.getValue().getRole());
	}

	@Test
	void phoneNumbersAndEmailsNeverReachTheAiOrTheLog() {
		Setup s = setup(true, 0, text("I can't see phone numbers."));
		s.service().ask(CUSTOMER, "my number is +91 98765 43210, mail a.b@example.com", List.of(), "en");
		String sent = s.requests().get(0).toString();
		assertFalse(sent.contains("98765"));
		assertFalse(sent.contains("example.com"));
		ArgumentCaptor<AssistantLog> log = ArgumentCaptor.forClass(AssistantLog.class);
		verify(s.logs()).save(log.capture());
		assertFalse(log.getValue().getQuestion().contains("98765"));
	}

	@Test
	void aShoppingListComesBackAsABasketToConfirm() {
		Setup s = setup(true, 0, call("read_shopping_list", "{\"text\":\"1 kg tomato\"}"), text("Check and tap Add to basket."));
		CustomerListService.Line line = new CustomerListService.Line("1 kg tomato", 1L, BigDecimal.ONE, UnitType.KG, true, "HIGH",
				BigDecimal.ONE, "KG", List.of());
		when(s.tools().run(eq("read_shopping_list"), anyMap(), eq(CUSTOMER))).thenReturn(new CustomerListService.ListResult(List.of(line)));
		AssistantService.Answer a = s.service().ask(CUSTOMER, "1 kg tomato", List.of(), "mr");
		assertEquals(List.of(line), a.basket());
		assertTrue(s.requests().get(0).toString().contains("Marathi"));
	}

	@Test
	void aGuideAnswerNamesOnlyThePartsItWasGiven() {
		Setup s = setup(true, 0, call("search_guide", "{\"question\":\"refund?\"}"),
				text("Tap Approve refund.\\nSOURCES: refund, made-up"));
		GuideService.Hit hit = new GuideService.Hit("refund", Map.of("en", "Refunds", "mr", "परतावा"), "text", List.of());
		when(s.tools().run(eq("search_guide"), anyMap(), eq(OWNER))).thenReturn(new GuideService.Result(List.of(hit)));
		AssistantService.Answer a = s.service().ask(OWNER, "refund?", List.of(), "mr");
		assertEquals("Tap Approve refund.", a.text());
		assertEquals(List.of("परतावा"), a.sources());
	}

	@Test
	void everyAnswerBringsTheNextQuestionsAsButtons() {
		Setup s = setup(true, 0, text("Sales are ₹4,200.\\nSOURCES: none\\nNEXT: How was yesterday? | Which vegetable sold most?"));
		AssistantService.Answer a = s.service().ask(OWNER, "Sales today?", List.of(), "en");
		assertEquals("Sales are ₹4,200.", a.text());
		assertEquals(List.of("How was yesterday?", "Which vegetable sold most?"), a.next());
		assertTrue(s.requests().get(0).toString().contains("NEXT: "));

		// Written as a list, with a question that was just asked, one too long and more than three.
		assertEquals(List.of("काल कशी होती?", "What to buy?", "Any loss?"), AssistantService.nextQuestions(
				"Fine.\n**NEXT:**\n1. काल कशी होती?\n- sales today?\n* \"What to buy?\"\n- " + "long ".repeat(30)
						+ "\n- Any loss?\n- One more?", "Sales today?"));
		assertEquals(List.of(), AssistantService.nextQuestions("The next: nothing.", "x"));
	}

	@Test
	void preparingAPurchaseOnlyFillsFormsPerSupplier() {
		BuyListService buyList = mock(BuyListService.class);
		var line = new BuyListService.BuyListLine(1L, "Onion", null, null, "KG", BigDecimal.ONE, BigDecimal.TEN, new BigDecimal("9"),
				new BigDecimal("20"), LocalDate.of(2026, 12, 22), new BigDecimal("180"), true, null, false);
		when(buyList.tomorrow(3)).thenReturn(new BuyListService.BuyList(LocalDate.of(2026, 12, 24), 3, 2, new BigDecimal("360"), 0,
				List.of(new BuyListService.SupplierGroup(5L, "Mandi One", List.of(line), new BigDecimal("180")),
						new BuyListService.SupplierGroup(6L, "Farm Two", List.of(line), new BigDecimal("180"))), 0, null, List.of(), null));
		AssistantTools tools = mock(AssistantTools.class, org.mockito.Mockito.CALLS_REAL_METHODS);
		org.springframework.test.util.ReflectionTestUtils.setField(tools, "buyList", buyList);

		var forms = (AssistantTools.PurchaseForms) tools.run("prepare_purchase", Map.of("days", 9, "supplier", "farm"), OWNER);

		assertEquals(3, forms.days()); // never more than three days of vegetables
		assertEquals(List.of("Farm Two"), forms.forms().stream().map(AssistantTools.PurchaseForm::supplierName).toList());
		assertEquals(new BigDecimal("9"), forms.forms().getFirst().items().getFirst().quantity());
		org.mockito.Mockito.verify(buyList).tomorrow(3);
		org.mockito.Mockito.verifyNoMoreInteractions(buyList);
		// Staff may fill in what came, but the buy list with its rates is for the owner only.
		Object staff = tools.run("prepare_purchase", Map.of(), new Caller(2L, "9000000002", Role.STAFF));
		assertTrue(((Map<?, ?>) staff).get("error").toString().contains("for the owner only"));
		assertEquals(Map.of("error", "not allowed for this user"),
				tools.run("prepare_prices", Map.of(), new Caller(2L, "9000000002", Role.STAFF)));
		assertEquals(Map.of("error", "not allowed for this user"), tools.run("prepare_purchase", Map.of(), CUSTOMER));
	}

	@Test
	void newPricesTheAiFillsInReachTheAppAsAListToCheck() {
		Setup s = setup(true, 0, call("prepare_prices", "{\"items\":[{\"who\":\"onion\",\"change\":5}]}"), text("Please check."));
		var line = new com.tazatokri.assistant.AssistantForms.PriceLine(1L, "Onion", "KG", new BigDecimal("30.00"),
				new BigDecimal("35.00"));
		when(s.tools().run(eq("prepare_prices"), anyMap(), eq(OWNER)))
				.thenReturn(new com.tazatokri.assistant.AssistantForms.PriceForm(List.of(line), List.of(), "not saved"));
		AssistantService.Answer answer = s.service().ask(OWNER, "onion 5 more", List.of(), "en");
		assertEquals(List.of(line), answer.prices());
		assertNull(answer.forms());
	}

	@Test
	void stopsAtTheDailyLimitWithoutCallingTheAi() {
		Setup s = setup(true, 20, text("never"));
		assertThrows(BadRequestException.class, () -> s.service().ask(CUSTOMER, "hi", List.of(), "en"));
		verify(s.model(), never()).generate(anyString(), anyMap());
	}

	@Test
	void byDefaultOnlyOwnerAndStaffCanUseIt() {
		Setup s = setup("OWNER,STAFF", true, 0, text("never"));
		assertFalse(s.service().status(CUSTOMER).enabled());
		assertTrue(s.service().status(OWNER).enabled());
		assertFalse(s.service().status(new Caller(3L, "9000000003", Role.DELIVERY)).enabled());
		assertThrows(BadRequestException.class, () -> s.service().ask(CUSTOMER, "my orders?", List.of(), "en"));
		verify(s.model(), never()).generate(anyString(), anyMap());
	}

	@Test
	void doesNothingWhenSwitchedOff() {
		Setup s = setup(false, 0, text("never"));
		assertFalse(s.service().isEnabled());
		assertThrows(BadRequestException.class, () -> s.service().ask(OWNER, "sales?", List.of(), "en"));
		verify(s.model(), never()).generate(anyString(), anyMap());
	}

	@Test
	void anAiThatKeepsCallingToolsIsStopped() {
		Setup s = setup(true, 0, call("trending", "{}"));
		when(s.tools().run(any(), anyMap(), any())).thenReturn(Map.of("trending", List.of()));
		AssistantService.Answer a = s.service().ask(OWNER, "loop", List.of(), "en");
		assertEquals(AssistantService.MAX_TOOL_ROUNDS + 1, s.requests().size());
		assertFalse(a.text().isBlank());
		// The last request offers no tools, so the AI has to answer in words.
		assertNull(s.requests().get(s.requests().size() - 1).get("tools"));
	}

	@Test
	void whenTheMainModelFailsHalfwayTheBackupAnswersFromTheStart() {
		Setup s = setup(true, 0, text("unused"));
		when(s.tools().run(any(), anyMap(), any())).thenReturn(Map.of("vegetables", List.of()));
		when(s.model().generate(eq("main"), anyMap())).thenReturn(call("prices_today", "{}"))
				.thenThrow(new AiModelException(Reason.DAILY_LIMIT));
		List<String> backupRequests = new ArrayList<>();
		when(s.model().generate(eq("backup"), anyMap())).thenAnswer(inv -> {
			backupRequests.add(JSON.writeValueAsString(inv.getArgument(1)));
			return text("Answer from the backup.");
		});

		assertEquals("Answer from the backup.", s.service().ask(OWNER, "prices?", List.of(), "en").text());

		// Nothing of the first model's half-finished work goes to the other model.
		assertEquals(1, backupRequests.size());
		assertFalse(backupRequests.get(0).contains("functionCall"));
		ArgumentCaptor<AssistantLog> log = ArgumentCaptor.forClass(AssistantLog.class);
		verify(s.logs()).save(log.capture());
		assertTrue(log.getValue().isOk());
	}

	@Test
	void anEmptyReplyAlsoGoesToTheBackup() {
		JsonNode empty = reply("{\"candidates\":[{\"finishReason\":\"MALFORMED_FUNCTION_CALL\"}]}");
		Setup s = setup(true, 0, text("unused"));
		when(s.model().generate(eq("main"), anyMap())).thenReturn(empty);
		when(s.model().generate(eq("backup"), anyMap())).thenReturn(text("Backup answer."));
		assertEquals("Backup answer.", s.service().ask(OWNER, "hi", List.of(), "en").text());
		// The monthly note treats an empty reply the same way.
		var noteText = org.springframework.util.ReflectionUtils.findMethod(
				com.tazatokri.assistant.ProductHealthService.class, "noteText", JsonNode.class);
		noteText.setAccessible(true);
		assertEquals("Good month.", org.springframework.util.ReflectionUtils.invokeMethod(noteText, null, text("Good month.")));
		assertThrows(AiModelException.class, () -> org.springframework.util.ReflectionUtils.invokeMethod(noteText, null, empty));
	}

	private static Reason bothFail(Reason main, Reason backup) {
		Setup s = setup(true, 0, text("unused"));
		when(s.model().generate(eq("main"), anyMap())).thenThrow(new AiModelException(main));
		when(s.model().generate(eq("backup"), anyMap())).thenThrow(new AiModelException(backup));
		AiModelException e = assertThrows(AiModelException.class, () -> s.service().ask(OWNER, "hi", List.of(), "en"));
		ArgumentCaptor<AssistantLog> log = ArgumentCaptor.forClass(AssistantLog.class);
		verify(s.logs()).save(log.capture());
		assertFalse(log.getValue().isOk()); // so it does not count towards the daily limit
		return e.getReason();
	}

	@Test
	void saysTheDailyLimitIsUsedUpOnlyWhenWaitingAMinuteCannotHelp() {
		assertEquals(Reason.DAILY_LIMIT, bothFail(Reason.DAILY_LIMIT, Reason.DAILY_LIMIT));
		assertEquals(Reason.BUSY, bothFail(Reason.BUSY, Reason.DAILY_LIMIT));
		assertEquals(Reason.BUSY, bothFail(Reason.DAILY_LIMIT, Reason.BUSY));
	}

	@Test
	void onlyTheOwnerCanSeeOrWriteTheMonthlyNote() throws NoSuchMethodException {
		assertEquals("hasRole('OWNER')", AssistantController.class.getMethod("productHealth", String.class, String.class)
				.getAnnotation(PreAuthorize.class).value());
		assertEquals("hasRole('OWNER')", AssistantController.class
				.getMethod("writeProductHealth", AssistantController.HealthRequest.class).getAnnotation(PreAuthorize.class).value());
		assertEquals("isAuthenticated()", AssistantController.class
				.getMethod("ask", AssistantController.AskRequest.class, org.springframework.security.core.Authentication.class)
				.getAnnotation(PreAuthorize.class).value());
	}

	@Test
	void theMonthlyNoteGetsSalesWastageAndMissedSalesPerVegetable() throws Exception {
		VegetableProfit.Line tomato = new VegetableProfit.Line(1L, "Tomato", null, null, UnitType.KG, new BigDecimal("50"),
				new BigDecimal("2000"), new BigDecimal("20"), new BigDecimal("1000"), new BigDecimal("1000"), new BigDecimal("50"),
				new BigDecimal("8"), new BigDecimal("160"), new BigDecimal("14"), new BigDecimal("840"), false);
		MissedSalesService.Line methi = new MissedSalesService.Line(2L, "Methi", null, null, UnitType.BUNCH, BigDecimal.ZERO,
				BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO,
				BigDecimal.ZERO, new BigDecimal("3"), new BigDecimal("60"), 4, 3, new BigDecimal("60"));
		MissedSalesService.Totals totals = new MissedSalesService.Totals(new BigDecimal("60"), BigDecimal.ZERO, BigDecimal.ZERO,
				BigDecimal.ZERO, BigDecimal.ZERO, new BigDecimal("60"), BigDecimal.ZERO, 3, 0, 0, 3, 1, BigDecimal.ZERO);
		MissedSalesService.Report missed = new MissedSalesService.Report("2026-11", LocalDate.of(2026, 11, 1),
				LocalDate.of(2026, 11, 30), null, totals, List.of(methi));

		var facts = com.tazatokri.assistant.ProductHealthService.class.getDeclaredMethod("facts", String.class, LocalDate.class,
				LocalDate.class, List.class, MissedSalesService.Report.class);
		facts.setAccessible(true);
		@SuppressWarnings("unchecked")
		Map<String, Object> out = (Map<String, Object>) facts.invoke(null, "2026-11", LocalDate.of(2026, 11, 1),
				LocalDate.of(2026, 11, 30), List.of(tomato), missed);

		@SuppressWarnings("unchecked")
		List<Map<String, Object>> vegs = (List<Map<String, Object>>) out.get("vegetables");
		assertEquals("Tomato", vegs.get(0).get("name")); // biggest seller first
		assertEquals(new BigDecimal("14"), vegs.get(0).get("wastagePercent"));
		assertEquals(4, vegs.get(1).get("daysSwitchedOff"));
		assertEquals(1, out.get("complaints"));
		assertFalse(JSON.writeValueAsString(out).contains("phone"));
	}
}
