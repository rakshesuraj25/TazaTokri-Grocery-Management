package com.tazatokri.assistant;

import java.math.BigDecimal;
import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** What the owner chose for the price suggestions. There is only one row. */
@Entity
@Table(name = "price_suggestion_settings")
@Getter
@Setter
@NoArgsConstructor
public class PriceSuggestionSettings {

	public static final long ONLY_ID = 1L;

	@Id
	private Long id = ONLY_ID;

	@Column(nullable = false, length = 150)
	private String city;

	@Column(name = "margin_percent", nullable = false, precision = 5, scale = 2)
	private BigDecimal marginPercent;

	/** Transport, labour and sorting on top of a mandi price. Not added to our own purchases: they include transport. */
	@Column(name = "extra_per_kg", nullable = false, precision = 8, scale = 2)
	private BigDecimal extraPerKg;

	@Column(name = "updated_at", nullable = false)
	private LocalDateTime updatedAt;
}
