package com.tazatokri.report;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/** Owner-only, read-only: today's summary in numbers plus warning codes. */
@RestController
public class DaySummaryController {

	private final DaySummaryService service;

	public DaySummaryController(DaySummaryService service) {
		this.service = service;
	}

	@GetMapping("/api/reports/day-summary")
	@PreAuthorize("hasRole('OWNER')")
	public DaySummaryService.DaySummary daySummary() {
		return service.today();
	}
}
