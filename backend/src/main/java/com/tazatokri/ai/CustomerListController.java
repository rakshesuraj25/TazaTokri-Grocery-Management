package com.tazatokri.ai;

import org.springframework.http.MediaType;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.tazatokri.ai.AiDtos.RawTextExtractRequest;
import com.tazatokri.ai.CustomerListService.ListResult;

/**
 * Phase 4.4: read a customer's typed or pasted shopping list (rules only, no AI, nothing stored).
 * Owner and staff may use it too, so they can try the shop the way customers see it.
 */
@RestController
@RequestMapping("/api/customer/list-to-basket")
@PreAuthorize("hasAnyRole('CUSTOMER','OWNER','STAFF')")
public class CustomerListController {

	private final CustomerListService service;

	public CustomerListController(CustomerListService service) {
		this.service = service;
	}

	@PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
	public ListResult read(@RequestBody RawTextExtractRequest req) {
		return service.read(req != null ? req.rawText() : null);
	}
}
