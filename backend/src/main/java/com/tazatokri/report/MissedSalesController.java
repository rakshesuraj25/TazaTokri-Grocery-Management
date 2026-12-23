package com.tazatokri.report;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Owner-only, read-only (Phase 5.1): sales missed in a month, per vegetable. */
@RestController
public class MissedSalesController {

	private final MissedSalesService service;

	public MissedSalesController(MissedSalesService service) {
		this.service = service;
	}

	/** {@code month} looks like 2026-12; empty means the current month. */
	@GetMapping("/api/reports/missed-sales")
	@PreAuthorize("hasRole('OWNER')")
	public MissedSalesService.Report missedSales(@RequestParam(required = false) String month) {
		return service.forMonth(month);
	}
}
