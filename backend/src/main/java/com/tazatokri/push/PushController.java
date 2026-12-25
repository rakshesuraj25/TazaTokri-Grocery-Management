package com.tazatokri.push;

import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** Switching phone alerts on and off. Everybody who is signed in, each for their own phone. */
@RestController
@RequestMapping("/api/push")
public class PushController {

	public record SubscribeRequest(
			@NotBlank @Size(max = 1000) String endpoint,
			@NotBlank @Size(max = 120) String p256dh,
			@NotBlank @Size(max = 40) String auth,
			@NotNull @Pattern(regexp = "en|mr|hi") String language,
			boolean forShop) {}

	public record EndpointRequest(@NotBlank @Size(max = 1000) String endpoint) {}

	private final PushService service;

	public PushController(PushService service) {
		this.service = service;
	}

	@GetMapping("/key")
	public Map<String, String> key() {
		return Map.of("publicKey", service.publicKey());
	}

	@PostMapping("/subscribe")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void subscribe(@Valid @RequestBody SubscribeRequest r, Authentication auth) {
		service.subscribe(auth.getName(), r.endpoint(), r.p256dh(), r.auth(), r.language(), r.forShop());
	}

	@PostMapping("/unsubscribe")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void unsubscribe(@Valid @RequestBody EndpointRequest r, Authentication auth) {
		service.unsubscribe(auth.getName(), r.endpoint());
	}

	@PostMapping("/test")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void test(@Valid @RequestBody EndpointRequest r, Authentication auth) {
		service.test(auth.getName(), r.endpoint());
	}
}
