package com.tazatokri.catalog;

import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** The shop's own photo of a vegetable. It is not a part of {@link Vegetable}, so that no list ever loads it. */
@Entity
@Table(name = "vegetable_photos")
@Getter
@NoArgsConstructor
public class VegetablePhoto {

	@Id
	private Long vegetableId;

	@Column(nullable = false, columnDefinition = "mediumblob")
	private byte[] image;

	@Column(nullable = false)
	private LocalDateTime takenAt;

	/** The photo link of the vegetable before its first own photo. */
	@Column(length = 500)
	private String linkBefore;

	VegetablePhoto(Long vegetableId, byte[] image, String linkBefore) {
		this.vegetableId = vegetableId;
		this.linkBefore = linkBefore;
		replace(image);
	}

	void replace(byte[] newImage) {
		this.image = newImage;
		this.takenAt = LocalDateTime.now();
	}
}
