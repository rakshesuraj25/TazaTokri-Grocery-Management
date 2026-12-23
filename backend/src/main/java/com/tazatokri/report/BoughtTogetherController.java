package com.tazatokri.report;

import java.util.List;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Phase 5.3: "often bought together". Read-only. */
@RestController
public class BoughtTogetherController {

	private static final int MAX_IDS = 50;

	private final BoughtTogetherService service;

	public BoughtTogetherController(BoughtTogetherService service) {
		this.service = service;
	}

	/** Shop basket suggestions. Public like the catalog: returns vegetable ids only. */
	@GetMapping("/api/public/vegetables/together")
	public List<Long> together(@RequestParam(defaultValue = "") List<Long> ids) {
		return service.suggestFor(ids.stream().limit(MAX_IDS).toList());
	}

	/** Owner: the most common pairs, as combo ideas. */
	@GetMapping("/api/reports/bought-together")
	@PreAuthorize("hasRole('OWNER')")
	public BoughtTogetherService.PairsReport pairs() {
		return service.topPairs();
	}
}
