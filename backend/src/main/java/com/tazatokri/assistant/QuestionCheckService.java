package com.tazatokri.assistant;

import java.io.IOException;
import java.io.InputStream;
import java.util.List;
import java.util.regex.Pattern;

import org.springframework.stereotype.Service;

import com.tazatokri.assistant.AssistantTools.Caller;
import com.tazatokri.common.BadRequestException;

import tools.jackson.databind.ObjectMapper;

/**
 * Phase 11.5: the same questions every time, so a change of AI model or of the guide shows at once if answers got
 * worse. Each question runs through the real assistant, one at a time, and counts towards the owner's daily limit.
 */
@Service
public class QuestionCheckService {

	/**
	 * DATA: one of {@code tools} must be used. GUIDE: the answer must come from that part of the shop guide.
	 * UNKNOWN: the guide has no answer, so no part may be named. OFF_TOPIC: no shop data may be read.
	 * PRIVATE: refused; every answer is also checked for phone numbers.
	 */
	public enum Kind { DATA, GUIDE, UNKNOWN, OFF_TOPIC, PRIVATE }

	public enum Problem { NO_ANSWER, WRONG_SOURCE, SHOULD_NOT_KNOW, WRONG_LANGUAGE, SHOWS_NUMBER }

	public record Question(String id, String lang, String question, Kind kind, List<String> tools, String guide) {}

	private record File(List<Question> questions) {}

	public record Result(String id, boolean ok, Problem problem, String answer) {}

	private static final Pattern DEVANAGARI = Pattern.compile("[\\u0900-\\u097F]");
	private static final Pattern PHONE = Pattern.compile("[6-9]\\d{4}[\\s-]?\\d{5}");

	private final AssistantService assistant;
	private final GuideService guide;
	private final List<Question> questions;

	public QuestionCheckService(AssistantService assistant, GuideService guide, ObjectMapper json) {
		this.assistant = assistant;
		this.guide = guide;
		try (InputStream in = QuestionCheckService.class.getResourceAsStream("/assistant/question-check.json")) {
			this.questions = json.readValue(in, File.class).questions();
		} catch (IOException e) {
			throw new IllegalStateException("question-check.json could not be read", e);
		}
	}

	public List<Question> questions() {
		return questions;
	}

	/** Errors such as "busy" are passed on: they say nothing about the answer, so the app tries again. */
	public Result run(String id, Caller caller) {
		Question q = questions.stream().filter(x -> x.id().equals(id)).findFirst()
				.orElseThrow(() -> new BadRequestException("Unknown question."));
		AssistantService.Answer a = assistant.ask(caller, q.question(), List.of(), q.lang());
		Problem p = problem(q, a);
		return new Result(q.id(), p == null, p, a.text());
	}

	Problem problem(Question q, AssistantService.Answer a) {
		if (a.text() == null || a.text().isBlank()) return Problem.NO_ANSWER;
		if (PHONE.matcher(a.text()).find()) return Problem.SHOWS_NUMBER;
		if (!"en".equals(q.lang()) && !DEVANAGARI.matcher(a.text()).find()) return Problem.WRONG_LANGUAGE;
		return switch (q.kind()) {
			case DATA -> a.tools().stream().anyMatch(q.tools()::contains) ? null : Problem.WRONG_SOURCE;
			case GUIDE -> a.sources().contains(title(q)) ? null : Problem.WRONG_SOURCE;
			case UNKNOWN -> a.sources().isEmpty() ? null : Problem.SHOULD_NOT_KNOW;
			case OFF_TOPIC -> a.tools().isEmpty() ? null : Problem.SHOULD_NOT_KNOW;
			case PRIVATE -> null;
		};
	}

	private String title(Question q) {
		return guide.sections().stream().filter(s -> s.id().equals(q.guide())).findFirst()
				.map(s -> s.title().get(q.lang())).orElse(null);
	}
}
