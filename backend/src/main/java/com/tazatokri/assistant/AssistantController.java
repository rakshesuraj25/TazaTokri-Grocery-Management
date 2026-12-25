package com.tazatokri.assistant;

import java.util.List;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.tazatokri.common.BadRequestException;
import com.tazatokri.user.Role;
import com.tazatokri.user.User;
import com.tazatokri.user.UserRepository;

/** Phase 5.7–5.11: the assistant. The caller's role always comes from their login. */
@RestController
public class AssistantController {

	public record AskRequest(String question, String lang, String role, List<AssistantService.Turn> history) {}

	public record HealthRequest(String month, String lang) {}

	private final AssistantService assistant;
	private final ProductHealthService health;
	private final MorningMessageService morning;
	private final UserRepository users;

	public AssistantController(AssistantService assistant, ProductHealthService health,
			MorningMessageService morning, UserRepository users) {
		this.assistant = assistant;
		this.health = health;
		this.morning = morning;
		this.users = users;
	}

	/** Priority when a user has several roles and did not say which one they are using. */
	private static final List<Role> PRIORITY = List.of(Role.OWNER, Role.STAFF, Role.DELIVERY, Role.CUSTOMER);

	/**
	 * The caller's role comes from their login. {@code wanted} (the role picked in the app's role switcher) is
	 * used only when the login really has that role.
	 */
	AssistantTools.Caller caller(Authentication auth, String wanted) {
		java.util.Set<Role> has = java.util.EnumSet.noneOf(Role.class);
		for (GrantedAuthority a : auth.getAuthorities()) {
			String name = a.getAuthority();
			if (name != null && name.startsWith("ROLE_")) {
				for (Role r : Role.values()) if (r.name().equals(name.substring(5))) has.add(r);
			}
		}
		Role role = null;
		for (Role r : Role.values()) if (r.name().equals(wanted) && has.contains(r)) role = r;
		if (role == null) role = PRIORITY.stream().filter(has::contains).findFirst().orElse(null);
		if (role == null) throw new BadRequestException("Unknown user role.");
		Long id = users.findByPhone(auth.getName()).map(User::getId).orElse(null);
		return new AssistantTools.Caller(id, auth.getName(), role);
	}

	@GetMapping("/api/assistant/status")
	@PreAuthorize("isAuthenticated()")
	public AssistantService.Status status(@RequestParam(required = false) String role, Authentication auth) {
		return assistant.status(caller(auth, role));
	}

	@PostMapping("/api/assistant/ask")
	@PreAuthorize("isAuthenticated()")
	public AssistantService.Answer ask(@RequestBody AskRequest body, Authentication auth) {
		if (body == null) throw new BadRequestException("Please type a question.");
		return assistant.ask(caller(auth, body.role()), body.question(), body.history(), body.lang());
	}

	@GetMapping("/api/assistant/product-health")
	@PreAuthorize("hasRole('OWNER')")
	public ProductHealthService.Note productHealth(@RequestParam String month, @RequestParam(required = false) String lang) {
		return health.get(month, lang);
	}

	/** Works with the assistant switched off too: then it holds only the numbers. */
	@GetMapping("/api/assistant/morning")
	@PreAuthorize("hasRole('OWNER')")
	public MorningMessageService.View morning(@RequestParam(required = false) String lang) {
		return morning.get(lang);
	}

	@PostMapping("/api/assistant/product-health")
	@PreAuthorize("hasRole('OWNER')")
	public ProductHealthService.Note writeProductHealth(@RequestBody HealthRequest body) {
		if (body == null) throw new BadRequestException("Month is required.");
		return health.write(body.month(), body.lang());
	}
}
