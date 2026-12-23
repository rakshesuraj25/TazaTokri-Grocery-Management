package com.tazatokri.report;

import java.util.List;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Phase 5.3 "often bought together" and 5.5 "trending this week". Read-only. */
@RestController
public class BoughtTogetherController {

	private static final int MAX_IDS = 50;

	private final BoughtTogetherService service;
	private final TrendingService trending;

	public BoughtTogetherController(BoughtTogetherService service, TrendingService trending) {
		this.service = service;
		this.trending = trending;
	}

	/** Phase 5.5: trending this week, for the shop page and price board. Public, ids only. */
	@GetMapping("/api/public/vegetables/trending")
	public List<Long> trending() {
		return trending.trendingIds();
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
