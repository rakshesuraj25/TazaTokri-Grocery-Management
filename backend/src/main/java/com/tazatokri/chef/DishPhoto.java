package com.tazatokri.chef;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** The shop's own photo of a cooked dish. */
@Entity
@Table(name = "dish_photos")
@Getter
@NoArgsConstructor
public class DishPhoto {

	/** The name of its recipe in {@link RecipeBook}. */
	@Id
	@Column(length = 60)
	private String dish;

	@Column(nullable = false, columnDefinition = "mediumblob")
	private byte[] image;

	@Column(nullable = false)
	private long takenMs;

	DishPhoto(String dish, byte[] image) {
		this.dish = dish;
		this.image = image;
		this.takenMs = System.currentTimeMillis();
	}
}
