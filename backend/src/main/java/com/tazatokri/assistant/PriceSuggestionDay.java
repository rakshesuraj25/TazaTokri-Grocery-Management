package com.tazatokri.assistant;

import java.time.LocalDate;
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

/** The AI's choices for one day (JSON), and the settings they were made for. */
@Entity
@Table(name = "price_suggestion_days")
@Getter
@Setter
@NoArgsConstructor
public class PriceSuggestionDay {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(name = "suggestion_date", nullable = false, unique = true)
	private LocalDate suggestionDate;

	@Column(name = "settings_key", nullable = false, length = 200)
	private String settingsKey;

	@Column(nullable = false, columnDefinition = "TEXT")
	private String choices;

	@Column(name = "created_at", nullable = false)
	private LocalDateTime createdAt;
}
