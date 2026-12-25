package com.tazatokri.auth;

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

/** Forgotten passwords (owner only) and phone checks (owner and staff). */
@RestController
public class CustomerHelpController {

	private final PasswordHelpService passwords;
	private final PhoneCheckService phones;

	public CustomerHelpController(PasswordHelpService passwords, PhoneCheckService phones) {
		this.passwords = passwords;
		this.phones = phones;
	}

	@GetMapping("/api/owner/password-help")
	@PreAuthorize("hasRole('OWNER')")
	public List<PasswordHelpService.OpenRequest> openPasswordRequests() {
		return passwords.open();
	}

	@PostMapping("/api/owner/password-help/{id}/code")
	@PreAuthorize("hasRole('OWNER')")
	public PasswordHelpService.NewCode makeCode(@PathVariable Long id, Authentication auth) {
		return passwords.makeCode(id, auth.getName());
	}

	@PostMapping("/api/owner/password-help/{id}/refuse")
	@PreAuthorize("hasRole('OWNER')")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void refuse(@PathVariable Long id) {
		passwords.refuse(id);
	}

	@PostMapping("/api/staff/phone-checks")
	@PreAuthorize("hasAnyRole('OWNER','STAFF')")
	public PhoneCheckService.CheckedCustomer confirmPhone(
			@Valid @RequestBody PhoneCheckService.ConfirmPhoneRequest request, Authentication auth) {
		return phones.confirm(request, auth.getName());
	}

	@GetMapping("/api/account/phone-check")
	public PhoneCheckService.MyPhoneCheck myPhoneCheck(Authentication auth) {
		return phones.mine(auth.getName());
	}
}
