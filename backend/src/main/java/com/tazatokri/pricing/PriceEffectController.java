package com.tazatokri.pricing;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/** Owner only, read only: cheaper days against dearer days for each vegetable. */
@RestController
public class PriceEffectController {

	private final PriceEffectService service;

	public PriceEffectController(PriceEffectService service) {
		this.service = service;
	}

	@GetMapping("/api/pricing/effect")
	@PreAuthorize("hasRole('OWNER')")
	public PriceEffectService.Report effect() {
		return service.report();
	}
}
