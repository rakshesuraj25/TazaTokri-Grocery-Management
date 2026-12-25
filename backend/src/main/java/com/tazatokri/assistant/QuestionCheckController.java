package com.tazatokri.assistant;

import java.util.List;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RestController;

import com.tazatokri.user.Role;

/** Owner only: tests the assistant with a fixed set of questions, one request per question. */
@RestController
@PreAuthorize("hasRole('OWNER')")
public class QuestionCheckController {

	private final QuestionCheckService checks;
	private final AssistantController assistant;

	public QuestionCheckController(QuestionCheckService checks, AssistantController assistant) {
		this.checks = checks;
		this.assistant = assistant;
	}

	@GetMapping("/api/assistant/question-check")
	public List<QuestionCheckService.Question> questions() {
		return checks.questions();
	}

	@PostMapping("/api/assistant/question-check/{id}")
	public QuestionCheckService.Result run(@PathVariable String id, Authentication auth) {
		return checks.run(id, assistant.caller(auth, Role.OWNER.name()));
	}
}
