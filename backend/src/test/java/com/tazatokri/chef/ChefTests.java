package com.tazatokri.chef;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.timeout;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CountDownLatch;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import com.tazatokri.ai.AiModelException;
import com.tazatokri.assistant.AssistantModel;
import com.tazatokri.chef.ChefService.Recipe;
import com.tazatokri.chef.ChefService.Spice;
import com.tazatokri.chef.ChefService.Wish;
import com.tazatokri.common.ResourceNotFoundException;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/** TazaTokri Chef: our own recipe always, the AI's words only when they keep to our rules, and never a word of a customer. */
class ChefTests {

	private static final ObjectMapper JSON = new ObjectMapper();
	private static final Clock CLOCK = Clock.fixed(Instant.parse("2026-12-28T10:30:00Z"), ZoneId.of("Asia/Kolkata"));
	private static final Wish WISH = new Wish("matar-usal", "en", 4, Spice.MEDIUM, false, false);
	private static final String GOOD = """
			{"steps":[{"text":"Fry the onion until it turns golden.","minutes":6},
			{"text":"Add the peas and cook them soft, two whistles are enough.","minutes":12},
			{"text":"Let it rest and serve hot.","minutes":2}],
			"tip":"Mash a few peas for a thick gravy.",
			"menu":[{"id":"pav","why":"soaks up the gravy"},{"id":"koshimbir","why":"cool and fresh beside it"},
			{"id":"matar-usal","why":"itself"},{"id":"pizza","why":"unknown"}]}""";

	private final RecipeBook book = new RecipeBook(JSON);
	private final AssistantModel model = mock(AssistantModel.class);
	private final ChefRecipeRepository kept = mock(ChefRecipeRepository.class);
	private final Map<String, ChefRecipe> table = new ConcurrentHashMap<>();

	@BeforeEach
	void setUp() {
		when(model.isConfigured()).thenReturn(true);
		when(model.names()).thenReturn(List.of("main", "backup"));
		when(kept.findByWish(anyString())).thenAnswer(i -> Optional.ofNullable(table.get(i.<String>getArgument(0))));
		when(kept.save(any())).thenAnswer(i -> {
			ChefRecipe r = i.getArgument(0);
			table.put(r.getWish(), r);
			return r;
		});
	}

	private ChefService chef(boolean enabled, int perDay, long waitMs) {
		return new ChefService(book, kept, model, JSON, CLOCK, enabled, perDay, waitMs);
	}

	private ChefService chef() {
		return chef(true, 100, 5000);
	}

	private static JsonNode reply(String text) {
		return JSON.valueToTree(Map.of("candidates",
				List.of(Map.of("content", Map.of("parts", List.of(Map.of("text", text)))))));
	}

	private void says(String text) {
		when(model.generate(anyString(), anyMap())).thenReturn(reply(text));
	}

	@Test
	void everyRecipeOfOursIsCompleteInThreeLanguages() {
		assertEquals(133, book.recipes().size());
		book.recipes().forEach((id, r) -> {
			for (String lang : List.of("en", "mr", "hi")) {
				ChefService.Page page = chef().page(id, lang);
				assertFalse(page.recipe().ai());
				assertTrue(page.recipe().steps().size() >= 4, id);
				page.recipe().steps().forEach(s -> assertTrue(s.text().length() > 8 && s.minutes() > 0, id));
				page.home().forEach(h -> assertNotNull(h.name(), id + " " + h.item()));
				assertFalse(page.recipe().menu().isEmpty(), id);
				page.recipe().menu().forEach(m -> assertTrue(m.name() != null || book.recipes().containsKey(m.id()), id));
			}
		});
		assertEquals("मोहरी", chef().page("pohe", "mr").home().get(2).name());
		assertThrows(ResourceNotFoundException.class, () -> chef().page("pizza", "en"));
	}

	@Test
	void theAiWritesARecipeOnlyOnce() {
		says(GOOD);
		Recipe first = chef().forYou(WISH).join();
		assertTrue(first.ai());
		assertEquals("Fry the onion until it turns golden.", first.steps().getFirst().text());
		// Not the dish itself, and nothing that we do not know.
		assertEquals(List.of("pav", "koshimbir"), first.menu().stream().map(ChefService.MenuLine::id).toList());
		assertEquals("Pav", first.menu().get(0).name());
		assertNull(first.menu().get(1).name());

		// Five people cook in the same pot as four: the kept answer is good for them too.
		Recipe second = chef().forYou(new Wish("matar-usal", "en", 5, Spice.MEDIUM, false, false)).join();
		assertEquals(first, second);
		verify(model, times(1)).generate(anyString(), anyMap());
		// Another taste is another recipe.
		chef().forYou(new Wish("matar-usal", "en", 4, Spice.HOT, false, false)).join();
		verify(model, times(2)).generate(anyString(), anyMap());
	}

	@Test
	void googleGetsOurRecipeAndChoicesFromOurLists() {
		String sent = JSON.writeValueAsString(
				chef().request(new Wish("pohe", "mr", 12, Spice.MILD, true, true)));
		assertTrue(sent.contains("Kanda batata pohe"));
		assertTrue(sent.contains("for children"));
		assertTrue(sent.contains("without onion and garlic"));
		assertTrue(sent.contains("in a hurry"));
		assertTrue(sent.contains("a big pot"));
		// There is no field in which a customer could send anything else.
		assertEquals(6, Wish.class.getRecordComponents().length);
	}

	@ParameterizedTest
	@ValueSource(strings = {
			"not json at all",
			"{\"steps\":[]}",
			// An amount that may differ from the list beside it.
			"{\"steps\":[{\"text\":\"Fry the onion.\"},{\"text\":\"Add 2 cups of water.\"},{\"text\":\"Serve it hot.\"}]}",
			"{\"steps\":[{\"text\":\"Fry the onion.\"},{\"text\":\"Add the chicken pieces.\"},{\"text\":\"Serve it hot.\"}]}",
			"{\"steps\":[{\"text\":\"Fry the onion.\"},{\"text\":\"See www.example.com\"},{\"text\":\"Serve it hot.\"}]}",
			// Another language than the cook asked for.
			"{\"steps\":[{\"text\":\"कांदा परता आणि मटार घाला.\"},{\"text\":\"झाकण ठेवा.\"},{\"text\":\"गरम वाढा.\"}]}" })
	void whatBreaksOurRulesIsNeverShown(String answer) {
		says(answer);
		Recipe r = chef().forYou(WISH).join();
		assertFalse(r.ai());
		assertEquals(chef().page("matar-usal", "en").recipe(), r);
		verify(kept, never()).save(any());
		// Both models had their chance.
		verify(model).generate(eq("backup"), anyMap());
	}

	/** Google wrote "पोिी" for "पोळी" on the live app on 28 December 2026. */
	@Test
	void aBrokenWordIsNeverShown() {
		assertTrue(ChefService.isBroken("गरमागरम पोिी बहुत अच्छी लगती है।"));
		book.recipes().values().forEach(r -> {
			for (String lang : List.of("mr", "hi")) {
				assertFalse(ChefService.isBroken(r.tip().in(lang)), r.tip().in(lang));
				r.steps().forEach(s -> assertFalse(ChefService.isBroken(s.in(lang)), s.in(lang)));
			}
		});
		Wish hindi = new Wish("matar-usal", "hi", 4, Spice.MEDIUM, false, false);
		String good = """
				{"steps":[{"text":"तेल में जीरा तड़काएँ।"},{"text":"मटर डालकर नरम पकाएँ।"},{"text":"गरम परोसें।"}],
				"tip":"थोड़े मटर मसल लें।","menu":[{"id":"poli","why":"गरम पोळी साथ में"},{"id":"koshimbir","why":"ठंडी और ताज़ी"}]}""";
		says(good.replace("मटर डालकर", "मटर डािलकर"));
		assertFalse(chef().forYou(hindi).join().ai());

		// One that was kept before this check is shown without the broken sentence.
		says(good);
		assertEquals("गरम पोळी साथ में", chef().forYou(hindi).join().menu().getFirst().why());
		table.replaceAll((wish, r) -> new ChefRecipe(wish, r.getBody().replace("पोळी", "पोिी"), r.getMadeAt()));
		Recipe kept = chef().forYou(hindi).join();
		assertTrue(kept.ai());
		assertNull(kept.menu().getFirst().why());
		assertEquals("ठंडी और ताज़ी", kept.menu().get(1).why());
	}

	@Test
	void aRecipeWithoutOnionNamesNone() {
		says(GOOD);
		Wish plain = new Wish("matar-usal", "en", 4, Spice.MEDIUM, true, false);
		assertFalse(chef().forYou(plain).join().ai());
		says(GOOD.replace("Fry the onion until it turns golden.", "Fry the cumin until it smells good."));
		assertTrue(chef().forYou(plain).join().ai());
	}

	@Test
	void aTipOrAMenuThatIsNoGoodComesFromOurBook() {
		says("""
				{"steps":[{"text":"Fry the onion.","minutes":500},{"text":"Add the peas."},{"text":"Serve hot."}],
				"tip":"Drink beer with it.","menu":[{"id":"poli","why":"Add 2 cups"}]}""");
		Recipe r = chef().forYou(WISH).join();
		assertTrue(r.ai());
		assertEquals(90, r.steps().getFirst().minutes());
		assertEquals("Mash a few peas into the gravy to make it thicker.", r.tip());
		assertEquals(List.of("poli", "pav", "koshimbir"), r.menu().stream().map(ChefService.MenuLine::id).toList());
		assertNull(r.menu().getFirst().why());
	}

	@Test
	void withoutTheAiEverybodyGetsOurRecipe() {
		assertFalse(chef(false, 100, 5000).page("pohe", "en").chefIsIn());
		assertFalse(chef(false, 100, 5000).forYou(WISH).join().ai());
		assertFalse(chef(true, 0, 5000).forYou(WISH).join().ai());
		when(model.isConfigured()).thenReturn(false);
		assertFalse(chef().forYou(WISH).join().ai());
		verify(model, never()).generate(anyString(), anyMap());
	}

	@Test
	void theDayHasALimitForAllTogether() {
		says(GOOD);
		when(kept.countByMadeAtGreaterThanEqual(any())).thenReturn(8L);
		ChefService chef = chef(true, 10, 5000);
		List<Boolean> byAi = new ArrayList<>();
		for (String dish : List.of("matar-usal", "bharit", "sambar")) {
			byAi.add(chef.forYou(new Wish(dish, "en", 4, Spice.MEDIUM, false, false)).join().ai());
		}
		assertEquals(List.of(true, true, false), byAi);
	}

	@Test
	void whenGoogleIsBusyNobodyWaitsForItAgainAtOnce() {
		when(model.generate(anyString(), anyMap())).thenThrow(new AiModelException(AiModelException.Reason.BUSY));
		ChefService chef = chef();
		assertFalse(chef.forYou(WISH).join().ai());
		assertFalse(chef.page("pohe", "en").chefIsIn());
		assertFalse(chef.forYou(new Wish("pohe", "en", 4, Spice.MEDIUM, false, false)).join().ai());
		verify(model, times(2)).generate(anyString(), anyMap()); // both models, for the first wish only
	}

	@Test
	void whoWaitedLongEnoughGetsOurRecipeAndTheNextOneTheAnswer() throws Exception {
		CountDownLatch ready = new CountDownLatch(1);
		when(model.generate(anyString(), anyMap())).thenAnswer(i -> {
			ready.await();
			return reply(GOOD);
		});
		ChefService chef = chef(true, 100, 150);
		CompletableFuture<Recipe> one = chef.forYou(WISH);
		CompletableFuture<Recipe> two = chef.forYou(WISH);
		assertFalse(one.join().ai());
		assertFalse(two.join().ai());
		ready.countDown();
		verify(kept, timeout(3000)).save(any());
		assertTrue(chef.forYou(WISH).join().ai());
		verify(model, times(1)).generate(anyString(), anyMap());
	}

	@Test
	void sizesOfThePotAndLanguages() {
		assertEquals(List.of(2, 4, 4, 8, 12, 12),
				List.of(ChefService.pot(1), ChefService.pot(3), ChefService.pot(5), ChefService.pot(6), ChefService.pot(9), ChefService.pot(400)));
		assertSame("mr", ChefService.language("mr"));
		assertEquals("en", ChefService.language("fr'; --"));
		assertNotEquals(chef().page("pohe", "mr").recipe(), chef().page("pohe", "hi").recipe());
	}
}
