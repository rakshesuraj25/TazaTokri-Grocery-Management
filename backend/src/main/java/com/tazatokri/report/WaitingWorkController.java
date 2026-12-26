package com.tazatokri.report;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class WaitingWorkController {

	private final WaitingWorkService service;

	public WaitingWorkController(WaitingWorkService service) {
		this.service = service;
	}

	@GetMapping("/api/staff/waiting")
	@PreAuthorize("hasAnyRole('OWNER','STAFF')")
	public WaitingWorkService.WaitingWork waiting(Authentication auth) {
		return service.now(auth.getAuthorities().stream().anyMatch(a -> "ROLE_OWNER".equals(a.getAuthority())));
	}
}
