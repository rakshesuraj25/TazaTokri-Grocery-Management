package com.tazatokri.assistant;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.Assumptions.assumeTrue;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;

import com.tazatokri.ai.AiModelException;
import com.tazatokri.user.Role;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/** Does the guide search find the right part? Staff questions in three languages, by words alone. */
class GuideSearchTests {

	private static final ObjectMapper JSON = new ObjectMapper();

	private static final String[][] QUESTIONS = {
			{"How do I make a bill?", "counter-sale"},
			{"How much change should I give back?", "counter-sale"},
			{"Customer sent a list on WhatsApp, how to bill it?", "fill-from-list"},
			{"How to print the receipt again?", "receipt"},
			{"I saved a wrong bill, what now?", "wrong-bill"},
			{"Internet is not working, how do I sell?", "app-down"},
			{"New online order came, what are the steps?", "confirm-order"},
			{"Why is the packed next order button grey?", "packing-mode"},
			{"One item in the order is rotten", "item-missing"},
			{"How do I refund a customer?", "refund"},
			{"Where do I enter spoiled tomatoes?", "wastage"},
			{"Customers cannot see methi online", "available-today"},
			{"How to enter today's mandi purchase?", "record-purchase"},
			{"How do I change the price of onion?", "selling-price"},
			{"The customer has no OTP", "no-otp"},
			{"Nobody was home, what does the rider do?", "not-delivered"},
			{"How do I close the day's cash?", "cash-closing"},
			{"How do I add a new worker?", "add-person"},
			{"बिल कसे बनवायचे?", "counter-sale"},
			{"चुकीचे बिल झाले, काय करू?", "wrong-bill"},
			{"खराब भाजी कुठे नोंदवायची?", "wastage"},
			{"ग्राहकाला पैसे परत कसे द्यायचे?", "refund"},
			{"नेट बंद आहे, बिल कसे करू?", "app-down"},
			{"भाव कसा बदलायचा?", "selling-price"},
			{"उद्या काय खरेदी करायचे?", "buy-list"},
			{"बिल कैसे बनाएँ?", "counter-sale"},
			{"गलत बिल बन गया, क्या करूँ?", "wrong-bill"},
			{"खरीद कैसे दर्ज करें?", "record-purchase"},
			{"ग्राहक के पास ओटीपी नहीं है", "no-otp"},
			{"राइडर से नकद कैसे जमा करें?", "rider-cash"},
			{"A rider quit, how do I block his login?", "stop-login"},
			{"कर्मचारी सोडून गेला, लॉगिन बंद कसे करू?", "stop-login"},
			{"What is the red number in the menu?", "waiting-work"},
			{"Why does tomato show cheaper now?", "cheaper-now"},
			{"जुना भाव कापलेला का दिसतो?", "cheaper-now"},
			{"मेरी प्रोफ़ाइल का चित्र कैसे बदलें?", "my-profile"},
			{"A customer has a new phone number, what do I do?", "new-number"},
			{"ग्राहकाचा फोन नंबर बदलला, काय करायचे?", "new-number"},
			{"राइडर का नंबर बदल गया, लॉगिन कैसे करे?", "new-number"},
			{"How can I set all prices fast?", "quick-prices"},
			{"सगळे भाव एकदम कसे भरायचे?", "quick-prices"},
			{"बोलकर भाव कैसे भरें?", "quick-prices"},
			{"New stock came, what is the easy way to enter it?", "quick-stock"},
			{"नवा माल आला, स्टॉक कसा भरायचा?", "quick-stock"},
			{"How do I sell sprouts?", "healthy-tokri"},
			{"मोड आलेली मटकी कशी विकायची?", "healthy-tokri"},
			{"A customer wants a recipe, what can I show?", "chef"},
			{"ग्राहक को रेसिपी कैसे दिखाऊँ?", "chef"},
	};

	private static GuideService guide(AssistantModel model) {
		return new GuideService(model, JSON);
	}

	@Test
	void findsTheRightPartForStaffQuestions() {
		GuideService guide = guide(mock(AssistantModel.class));
		List<String> missed = new ArrayList<>();
		for (String[] q : QUESTIONS) {
			List<String> ids = guide.search(q[0], Role.OWNER).sections().stream().map(GuideService.Hit::id).toList();
			if (!ids.contains(q[1])) missed.add(q[0] + " -> " + ids);
		}
		assertEquals(48, QUESTIONS.length);
		assertTrue(missed.size() <= 3, "missed: " + missed);
	}

	@Test
	void findsNothingForWordsTheGuideDoesNotHave() {
		assertTrue(guide(mock(AssistantModel.class)).search("cricket zebra", Role.OWNER).sections().isEmpty());
	}

	@Test
	void staffDoNotGetPartsAboutOwnerScreens() {
		GuideService guide = guide(mock(AssistantModel.class));
		assertTrue(guide.search("close cash drawer", Role.OWNER).sections().stream().anyMatch(h -> h.id().equals("cash-closing")));
		assertTrue(guide.search("close cash drawer", Role.STAFF).sections().stream().noneMatch(h -> h.id().equals("cash-closing")));
	}

	@Test
	void searchByMeaningFindsAPartThatSharesNoWords() {
		AssistantModel model = mock(AssistantModel.class);
		when(model.isConfigured()).thenReturn(true);
		GuideService guide = guide(model);
		List<GuideService.Section> parts = guide.sections();
		when(model.embed(anyList())).thenAnswer(inv -> {
			List<String> texts = inv.getArgument(0);
			if (texts.size() == 1) return List.of(new float[] {1, 0});
			return parts.stream().map(p -> p.id().equals("backup") ? new float[] {1, 0} : new float[] {0, 1}).toList();
		});
		assertEquals("backup", guide.search("zebra", Role.OWNER).sections().getFirst().id());
		guide.search("zebra", Role.OWNER);
		verify(model, times(3)).embed(anyList()); // the guide once, then only the questions
	}

	@Test
	void wordsStillWorkWhenGoogleDoesNotAnswer() {
		AssistantModel model = mock(AssistantModel.class);
		when(model.isConfigured()).thenReturn(true);
		when(model.embed(anyList())).thenThrow(new AiModelException(AiModelException.Reason.BUSY));
		GuideService guide = guide(model);
		assertEquals("refund", guide.search("refund", Role.OWNER).sections().getFirst().id());
		guide.search("refund", Role.OWNER);
		verify(model, times(1)).embed(anyList()); // not asked again straight away
	}

	/** Fails when a button is renamed in the app but not in the guide. */
	@Test
	void buttonNamesAreTheOnesOnTheScreen() throws Exception {
		Path locales = Path.of("..", "frontend", "src", "i18n", "locales");
		assumeTrue(Files.isDirectory(locales));
		for (String lang : List.of("en", "mr", "hi")) {
			JsonNode all = JSON.readTree(Files.readString(locales.resolve(lang + ".json")));
			for (GuideService.Section s : guide(mock(AssistantModel.class)).sections()) {
				for (Map<String, String> b : s.buttons()) {
					String path = "/" + b.get("key").replace('.', '/');
					JsonNode text = all.at(path).isMissingNode() ? all.at("/staff" + path) : all.at(path);
					String shown = text.asText("").replaceAll("\\s*\\(\\{\\{.*?\\}\\}.*?\\)|\\{\\{.*?\\}\\}", "").trim();
					assertEquals(shown, b.get(lang), s.id() + " " + b.get("key") + " " + lang);
				}
			}
		}
	}
}
