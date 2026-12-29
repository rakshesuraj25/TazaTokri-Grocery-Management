package com.tazatokri.pricing;

import java.util.Collection;
import java.util.List;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Prices the owner saw in other shops of the city. Saving them never changes our own prices. */
@RestController
@RequestMapping("/api/pricing/seen")
@PreAuthorize("hasRole('OWNER')")
public class SeenPriceController {

	public record SaveRequest(List<SeenPriceService.Entry> prices) {}

	private final SeenPriceService service;

	public SeenPriceController(SeenPriceService service) {
		this.service = service;
	}

	@GetMapping
	public Collection<SeenPriceService.Seen> get() {
		return service.current().values();
	}

	@PostMapping
	public Collection<SeenPriceService.Seen> save(@RequestBody SaveRequest body) {
		return service.save(body == null ? null : body.prices()).values();
	}
}
