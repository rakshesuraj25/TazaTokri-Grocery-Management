package com.tazatokri.auth;

import java.time.Clock;
import java.time.LocalDateTime;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.tazatokri.common.BadRequestException;
import com.tazatokri.common.InvalidCredentialsException;
import com.tazatokri.user.User;
import com.tazatokri.user.UserRepository;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

/**
 * Free phone check, without SMS. The customer sends the shop a WhatsApp message with the code shown in the app.
 * WhatsApp shows the shop the sender's real number. Staff type that number and the code, and the app compares
 * both with the account, so nobody has to compare numbers by eye.
 */
@Service
public class PhoneCheckService {

	private static final Logger log = LoggerFactory.getLogger(PhoneCheckService.class);

	private final UserRepository users;
	private final JwtService jwt;
	private final Clock clock;

	public PhoneCheckService(UserRepository users, JwtService jwt, Clock clock) {
		this.users = users;
		this.jwt = jwt;
		this.clock = clock;
	}

	/** code is null once the number is checked. */
	public record MyPhoneCheck(boolean checked, String code) {}

	public record ConfirmPhoneRequest(
			@NotBlank(message = "Mobile number is required")
			@Pattern(regexp = "^[6-9]\\d{9}$", message = "Enter a valid 10-digit Indian mobile number")
			String phone,

			@NotBlank(message = "Code is required")
			@Pattern(regexp = "^\\d{6}$", message = "The code has 6 digits")
			String code) {}

	public record CheckedCustomer(String fullName, String phone) {}

	@Transactional(readOnly = true)
	public MyPhoneCheck mine(String phone) {
		User user = users.findByPhone(phone).filter(User::isActive).orElseThrow(InvalidCredentialsException::new);
		boolean checked = user.getPhoneCheckedAt() != null;
		return new MyPhoneCheck(checked, checked ? null : codeFor(user));
	}

	@Transactional
	public CheckedCustomer confirm(ConfirmPhoneRequest request, String staffPhone) {
		User staff = users.findByPhone(staffPhone).orElseThrow(InvalidCredentialsException::new);
		User customer = users.findByPhone(request.phone()).filter(User::isActive)
				.filter(u -> codeFor(u).equals(request.code()))
				.orElseThrow(() -> new BadRequestException(
						"This number and code do not belong to the same account. Do not accept it."));
		if (customer.getPhoneCheckedAt() == null) {
			customer.setPhoneCheckedAt(LocalDateTime.now(clock));
			customer.setPhoneCheckedBy(staff.getId());
			users.save(customer);
			log.info("Phone of user {} checked by user {}", customer.getId(), staff.getId());
		}
		return new CheckedCustomer(customer.getFullName(), customer.getPhone());
	}

	/** Always the same for one account and number, so it needs no storage; a new number gets a new code. */
	String codeFor(User user) {
		String digest = jwt.keyedDigest("phone-check:" + user.getId() + ":" + user.getPhone());
		return String.format("%06d", Long.parseLong(digest.substring(0, 12), 16) % 1_000_000);
	}
}
