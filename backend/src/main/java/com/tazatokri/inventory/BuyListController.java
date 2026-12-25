package com.tazatokri.inventory;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Owner-only, read-only: tomorrow's suggested purchases grouped by cheapest recent supplier. */
@RestController
public class BuyListController {

	private final BuyListService service;

	public BuyListController(BuyListService service) {
		this.service = service;
	}

	@GetMapping("/api/inventory/buy-list")
	@PreAuthorize("hasRole('OWNER')")
	public BuyListService.BuyList buyList(@RequestParam(defaultValue = "1") int coverDays,
			@RequestParam(defaultValue = "0") int festivalExtra) {
		return service.tomorrow(coverDays, festivalExtra);
	}
}
