package com.tazatokri.shop;

import java.util.List;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/** Who changed which setting, newest first. */
@RestController
public class SettingHistoryController {

	private final SettingHistoryService history;

	public SettingHistoryController(SettingHistoryService history) {
		this.history = history;
	}

	@GetMapping("/api/owner/setting-changes")
	@PreAuthorize("hasRole('OWNER')")
	public List<SettingHistoryService.Change> latest() {
		return history.latest();
	}
}
