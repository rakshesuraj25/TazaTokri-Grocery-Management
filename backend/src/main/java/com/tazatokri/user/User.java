package com.tazatokri.user;

import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.Objects;
import java.util.Set;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "users")
@Getter
@Setter
public class User {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(nullable = false, length = 100)
	private String fullName;

	@Column(nullable = false, unique = true, length = 15)
	private String phone;

	@Column(unique = true, length = 150)
	private String email;

	@Column(nullable = false)
	private String passwordHash;

	@Column(nullable = false)
	private boolean active = true;

	@ElementCollection(fetch = FetchType.EAGER)
	@CollectionTable(name = "user_roles", joinColumns = @JoinColumn(name = "user_id"))
	@Enumerated(EnumType.STRING)
	@Column(nullable = false, name = "role", length = 20)
	private Set<Role> roles = new HashSet<>();

	/** The profile picture: the name of one of our vegetable photos, or "photo-…" for an own {@link ProfilePhoto}; null = none. */
	@Column(length = 40)
	private String avatar;

	@Column(nullable = false, updatable = false)
	private LocalDateTime createdAt = LocalDateTime.now();

	/** When the shop checked that this number belongs to the account; null = not checked. */
	private LocalDateTime phoneCheckedAt;

	/** Who checked it (user id). */
	private Long phoneCheckedBy;

	/** A new number has not been checked yet, whoever changes it. */
	public void setPhone(String phone) {
		if (!Objects.equals(this.phone, phone)) {
			phoneCheckedAt = null;
			phoneCheckedBy = null;
		}
		this.phone = phone;
	}

	/** Staff or rider. The owner looks after these accounts. */
	public boolean isWorker() {
		return !roles.contains(Role.OWNER) && (roles.contains(Role.STAFF) || roles.contains(Role.DELIVERY));
	}
}
