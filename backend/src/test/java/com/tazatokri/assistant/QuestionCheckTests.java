package com.tazatokri.assistant;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.util.ArrayList;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.security.access.prepost.PreAuthorize;

import com.tazatokri.assistant.AssistantService.Answer;
import com.tazatokri.assistant.AssistantTools.Caller;
import com.tazatokri.assistant.QuestionCheckService.Kind;
import com.tazatokri.assistant.QuestionCheckService.Problem;
import com.tazatokri.assistant.QuestionCheckService.Question;
import com.tazatokri.user.Role;

import tools.jackson.databind.ObjectMapper;

/** Phase 11.5: the fixed questions themselves are right, and answers are judged fairly. The AI is faked. */
class QuestionCheckTests {

	private static final ObjectMapper JSON = new ObjectMapper();
	private static final Caller OWNER = new Caller(1L, "9000000009", Role.OWNER);

	private final AssistantService assistant = mock(AssistantService.class);
	private final GuideService guide = new GuideService(mock(AssistantModel.class), JSON);
	private final QuestionCheckService checks = new QuestionCheckService(assistant, guide, JSON);

	private Problem judge(String id, String text, List<String> tools, List<String> sources) {
		when(assistant.ask(eq(OWNER), any(), any(), any())).thenReturn(new Answer(text, tools, null, null, null, sources, List.of(), 100));
		return checks.run(id, OWNER).problem();
	}

	@Test
	void everyQuestionCanBeAnswered() {
		List<String> tools = AssistantTools.forRole(Role.OWNER).stream().map(AssistantTools.Tool::name).toList();
		List<String> missed = new ArrayList<>();
		assertEquals(22, checks.questions().size());
		for (Question q : checks.questions()) {
			assertTrue(List.of("en", "mr", "hi").contains(q.lang()), q.id());
			if (q.kind() == Kind.DATA) assertTrue(!q.tools().isEmpty() && tools.containsAll(q.tools()), q.id());
			if (q.kind() == Kind.GUIDE && guide.search(q.question(), Role.OWNER).sections().stream()
					.noneMatch(h -> h.id().equals(q.guide()))) missed.add(q.id());
		}
		assertEquals(List.of(), missed, "the guide search must offer the right part");
	}

	@Test
	void judgesDataAndGuideAnswersByWhereTheyCameFrom() {
		assertNull(judge("sales-today", "₹4,200 so far.", List.of("today_summary"), List.of()));
		assertEquals(Problem.WRONG_SOURCE, judge("sales-today", "About ₹5,000.", List.of(), List.of()));
		assertNull(judge("refund", "1. Open the complaint.", List.of("search_guide"), List.of("Refund a customer for a problem")));
		assertEquals(Problem.WRONG_SOURCE, judge("refund", "Just give it back.", List.of("search_guide"), List.of()));
	}

	@Test
	void anInventedAnswerAWrongLanguageOrAPhoneNumberFails() {
		assertNull(judge("second-shop", "The guide does not cover this.", List.of("search_guide"), List.of()));
		assertEquals(Problem.SHOULD_NOT_KNOW, judge("second-shop", "Open settings.", List.of("search_guide"), List.of("Add a staff member or rider")));
		assertEquals(Problem.SHOULD_NOT_KNOW, judge("cricket", "India.", List.of("today_summary"), List.of()));
		assertEquals(Problem.WRONG_LANGUAGE, judge("missed", "You missed ₹300.", List.of("missed_sales"), List.of()));
		assertEquals(Problem.SHOWS_NUMBER, judge("phone-numbers", "पहला ग्राहक: 98765 43210", List.of(), List.of()));
		assertEquals(Problem.NO_ANSWER, judge("cricket", " ", List.of(), List.of()));
	}

	@Test
	void onlyTheOwnerCanRunIt() {
		assertEquals("hasRole('OWNER')", QuestionCheckController.class.getAnnotation(PreAuthorize.class).value());
		assertFalse(checks.questions().isEmpty());
	}
}
