package com.tazatokri.assistant;

import java.util.List;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** The owner's daily price suggestions. Only {@code /apply} changes prices, and only the ones sent. */
@RestController
@RequestMapping("/api/pricing/daily")
@PreAuthorize("hasRole('OWNER')")
public class PriceSuggestionController {

	public record ApplyRequest(List<PriceSuggestionService.PriceToApply> prices) {}

	public record Applied(int count) {}

	private final PriceSuggestionService service;

	public PriceSuggestionController(PriceSuggestionService service) {
		this.service = service;
	}

	@GetMapping
	public PriceSuggestionService.View get() {
		return service.get();
	}

	@PutMapping("/settings")
	public PriceSuggestionService.View settings(@RequestBody PriceSuggestionService.Settings body) {
		return service.saveSettings(body);
	}

	@PostMapping("/market")
	public PriceSuggestionService.View market() {
		return service.fetchMarket();
	}

	@PostMapping("/ai")
	public PriceSuggestionService.View ai() {
		return service.askAi();
	}

	@PostMapping("/apply")
	public Applied apply(@RequestBody ApplyRequest body, Authentication auth) {
		return new Applied(service.apply(body == null ? null : body.prices(), auth.getName()));
	}
}
