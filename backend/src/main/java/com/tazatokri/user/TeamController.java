package com.tazatokri.user;

import java.util.List;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/owner/team")
@PreAuthorize("hasRole('OWNER')")
public class TeamController {

	private final TeamService service;

	public TeamController(TeamService service) {
		this.service = service;
	}

	@GetMapping
	public List<TeamService.TeamMember> team() {
		return service.team();
	}

	@PutMapping("/{id}")
	public TeamService.TeamMember change(@PathVariable Long id,
			@Valid @RequestBody TeamService.ChangeWorkerRequest request) {
		return service.change(id, request);
	}

	@PutMapping("/{id}/login")
	public TeamService.TeamMember switchLogin(@PathVariable Long id, @RequestParam boolean on) {
		return service.switchLogin(id, on);
	}
}
