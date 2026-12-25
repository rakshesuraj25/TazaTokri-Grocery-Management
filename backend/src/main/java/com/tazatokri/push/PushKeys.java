package com.tazatokri.push;

import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** The app's own key pair for phone alerts, one row. */
@Entity
@Table(name = "push_keys")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class PushKeys {

	static final long ONLY_ID = 1L;

	@Id
	private Long id = ONLY_ID;

	@Column(nullable = false, length = 120)
	private String publicKey;

	@Column(nullable = false, length = 80)
	private String privateKey;

	@Column(nullable = false)
	private LocalDateTime createdAt;

	PushKeys(String publicKey, String privateKey, LocalDateTime createdAt) {
		this.publicKey = publicKey;
		this.privateKey = privateKey;
		this.createdAt = createdAt;
	}
}
