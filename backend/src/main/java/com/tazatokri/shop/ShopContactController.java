package com.tazatokri.shop;

import java.time.Clock;
import java.time.LocalDateTime;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** The shop's name, address and numbers for customers. Everything may be empty until the owner fills it in. */
@RestController
public class ShopContactController {

	private static final String PHONE = "^$|^[6-9]\\d{9}$";
	private static final String PHONE_MESSAGE = "Enter a valid 10-digit Indian mobile number";

	public record ShopContactDto(
			@Size(max = 150, message = "Shop name is too long") String legalName,
			@Size(max = 300, message = "Address is too long") String address,
			@Pattern(regexp = PHONE, message = PHONE_MESSAGE) String phone,
			@Pattern(regexp = PHONE, message = PHONE_MESSAGE) String whatsapp,
			@Email(message = "Enter a valid email address")
			@Size(max = 150, message = "Email must be at most 150 characters") String email,
			@Size(max = 100, message = "Name is too long") String complaintsName) {

		static ShopContactDto from(ShopContact c) {
			return new ShopContactDto(c.getLegalName(), c.getAddress(), c.getPhone(), c.getWhatsapp(), c.getEmail(),
					c.getComplaintsName());
		}
	}

	private final ShopContactRepository contacts;
	private final Clock clock;

	public ShopContactController(ShopContactRepository contacts, Clock clock) {
		this.contacts = contacts;
		this.clock = clock;
	}

	@GetMapping("/api/public/shop-contact")
	public ShopContactDto get() {
		return ShopContactDto.from(contacts.findById(ShopContact.SINGLETON_ID).orElseGet(ShopContact::new));
	}

	@PutMapping("/api/owner/shop-contact")
	@PreAuthorize("hasRole('OWNER')")
	public ShopContactDto save(@Valid @RequestBody ShopContactDto body) {
		ShopContact c = contacts.findById(ShopContact.SINGLETON_ID).orElseGet(ShopContact::new);
		c.setLegalName(clean(body.legalName()));
		c.setAddress(clean(body.address()));
		c.setPhone(clean(body.phone()));
		c.setWhatsapp(clean(body.whatsapp()));
		c.setEmail(clean(body.email()));
		c.setComplaintsName(clean(body.complaintsName()));
		c.setUpdatedAt(LocalDateTime.now(clock));
		return ShopContactDto.from(contacts.save(c));
	}

	private static String clean(String value) {
		return value == null || value.isBlank() ? null : value.trim();
	}
}
