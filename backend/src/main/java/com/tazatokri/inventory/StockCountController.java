package com.tazatokri.inventory;

import java.math.BigDecimal;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;

@RestController
public class StockCountController {

	public record CountRequest(@NotNull Long vegetableId,
			@NotNull @DecimalMin("0") @Digits(integer = 6, fraction = 3) BigDecimal counted) {}

	private final StockCountService service;

	public StockCountController(StockCountService service) {
		this.service = service;
	}

	@GetMapping("/api/staff/stock-count")
	@PreAuthorize("hasAnyRole('OWNER','STAFF')")
	public List<StockCountService.Item> today() {
		return service.today();
	}

	@PostMapping("/api/staff/stock-count")
	@PreAuthorize("hasAnyRole('OWNER','STAFF')")
	public StockCountService.Count count(@Valid @RequestBody CountRequest req, Authentication auth) {
		boolean owner = auth.getAuthorities().stream().anyMatch(a -> a.getAuthority().equals("ROLE_OWNER"));
		return service.count(req.vegetableId(), req.counted(), auth.getName(), owner);
	}

	@GetMapping("/api/owner/stock-count/waiting")
	@PreAuthorize("hasRole('OWNER')")
	public List<StockCountService.Waiting> waiting() {
		return service.waiting();
	}

	@PostMapping("/api/owner/stock-count/{id}/accept")
	@PreAuthorize("hasRole('OWNER')")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void accept(@PathVariable Long id, Authentication auth) {
		service.accept(id, auth.getName());
	}

	@PostMapping("/api/owner/stock-count/{id}/reject")
	@PreAuthorize("hasRole('OWNER')")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void reject(@PathVariable Long id, Authentication auth) {
		service.reject(id, auth.getName());
	}
}
