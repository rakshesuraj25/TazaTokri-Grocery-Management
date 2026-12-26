package com.tazatokri.user;

import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** A person's own small photo. It is not a part of {@link User}, so that checking a login never loads it. */
@Entity
@Table(name = "profile_photos")
@Getter
@NoArgsConstructor
public class ProfilePhoto {

	@Id
	private Long userId;

	@Column(nullable = false, columnDefinition = "blob")
	private byte[] image;

	@Column(nullable = false)
	private LocalDateTime updatedAt;

	ProfilePhoto(Long userId, byte[] image) {
		this.userId = userId;
		this.image = image;
		this.updatedAt = LocalDateTime.now();
	}
}
