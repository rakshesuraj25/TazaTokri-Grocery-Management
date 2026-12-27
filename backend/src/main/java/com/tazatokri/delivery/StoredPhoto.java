package com.tazatokri.delivery;

import java.time.LocalDateTime;

import org.springframework.data.domain.Persistable;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** A photo of a reported problem or of a delivery. Written once and never changed. */
@Entity
@Table(name = "stored_photos")
@Getter
@NoArgsConstructor
public class StoredPhoto implements Persistable<String> {

	@Id
	@Column(length = 255)
	private String storageKey;

	@Column(nullable = false, columnDefinition = "mediumblob")
	private byte[] image;

	@Column(nullable = false)
	private LocalDateTime savedAt;

	StoredPhoto(String storageKey, byte[] image) {
		this.storageKey = storageKey;
		this.image = image;
		this.savedAt = LocalDateTime.now();
	}

	@Override
	public String getId() {
		return storageKey;
	}

	/** The key is made by the app, so it is always new: saving need not look for it first. */
	@Override
	public boolean isNew() {
		return true;
	}
}
