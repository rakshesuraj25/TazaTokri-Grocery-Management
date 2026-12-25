package com.tazatokri.common;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** Crashes in the web app. The browser tells our server, and the server cleans and forwards them. */
@RestController
public class ClientErrorController {

	public record ClientError(
			@NotBlank @Pattern(regexp = "^[A-Z_]{3,40}$") String category,
			@NotBlank @Size(max = 500) String message,
			@Size(max = 200) String page,
			@Size(max = 3000) String stack) {}

	private final SentryErrorReporter reporter;

	public ClientErrorController(SentryErrorReporter reporter) {
		this.reporter = reporter;
	}

	@PostMapping("/api/client-errors")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void report(@Valid @RequestBody ClientError error) {
		reporter.captureClientError(error.category(), error.page(), error.message(), error.stack());
	}
}
