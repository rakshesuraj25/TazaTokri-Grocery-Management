package com.tazatokri.chef;

import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** What the AI wrote for one wish, so that it is asked only once. */
@Entity
@Table(name = "chef_recipes")
@Getter
@Setter
@NoArgsConstructor
public class ChefRecipe {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	/** The dish and the choices, for example "matar-usal|mr|4|MILD|-|quick|1a2b3c4d". */
	@Column(nullable = false, length = 120, unique = true)
	private String wish;

	@Column(nullable = false, columnDefinition = "TEXT")
	private String body;

	@Column(name = "made_at", nullable = false)
	private LocalDateTime madeAt;

	public ChefRecipe(String wish, String body, LocalDateTime madeAt) {
		this.wish = wish;
		this.body = body;
		this.madeAt = madeAt;
	}
}
