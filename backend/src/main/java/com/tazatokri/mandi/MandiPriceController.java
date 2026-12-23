package com.tazatokri.mandi;

import java.time.LocalDate;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Phase 5.6: mandi prices. Owner only. Loading a file saves wholesale prices; it never changes our prices. */
@RestController
public class MandiPriceController {

	public record ImportRequest(String csv) {}

	private final MandiPriceService service;

	public MandiPriceController(MandiPriceService service) {
		this.service = service;
	}

	@PostMapping("/api/mandi/prices/import")
	@PreAuthorize("hasRole('OWNER')")
	public MandiPriceService.ImportResult importPrices(@RequestBody ImportRequest body) {
		return service.importCsv(body == null ? null : body.csv());
	}

	@GetMapping("/api/mandi/prices/compare")
	@PreAuthorize("hasRole('OWNER')")
	public MandiPriceService.Comparison compare(
			@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
			@RequestParam(required = false) String market) {
		return service.compare(date, market);
	}
}
