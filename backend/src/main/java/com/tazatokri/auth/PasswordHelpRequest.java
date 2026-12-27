package com.tazatokri.auth;

import java.time.LocalDateTime;

import org.hibernate.annotations.DynamicUpdate;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

/**
 * Someone forgot the password, or wants a new phone number, and asked the shop. Kept after closing, to show who made a
 * code and when.
 */
@Entity
@Table(name = "password_help_requests")
@DynamicUpdate
@Getter
@Setter
public class PasswordHelpRequest {

	public enum Outcome { PASSWORD_CHANGED, NUMBER_CHANGED, REFUSED, REPLACED, WITHDRAWN }

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(name = "user_id", nullable = false, updatable = false)
	private Long userId;

	/** The wished number; the code goes there. Null = a forgotten password. Emptied when the request is closed. */
	@Column(name = "new_phone", length = 15)
	private String newPhone;

	@Column(name = "requested_at", nullable = false, updatable = false)
	private LocalDateTime requestedAt;

	@Column(name = "code_digest", length = 64)
	private String codeDigest;

	@Column(name = "code_expires_at")
	private LocalDateTime codeExpiresAt;

	@Column(name = "code_created_by")
	private Long codeCreatedBy;

	@Column(nullable = false)
	private int attempts;

	@Column(name = "closed_at")
	private LocalDateTime closedAt;

	@Enumerated(EnumType.STRING)
	@Column(length = 20)
	private Outcome outcome;
}
