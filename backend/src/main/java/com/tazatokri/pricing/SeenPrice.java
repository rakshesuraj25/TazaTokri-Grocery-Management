package com.tazatokri.pricing;

import java.math.BigDecimal;
import java.time.LocalDate;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** What another shop in the city asked for one unit of a vegetable on a day, as the owner saw it. */
@Entity
@Table(name = "seen_prices")
@Getter
@Setter
@NoArgsConstructor
public class SeenPrice {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(name = "vegetable_id", nullable = false)
	private Long vegetableId;

	@Column(name = "seen_on", nullable = false)
	private LocalDate seenOn;

	@Column(nullable = false, precision = 10, scale = 2)
	private BigDecimal price;

	public SeenPrice(Long vegetableId, LocalDate seenOn, BigDecimal price) {
		this.vegetableId = vegetableId;
		this.seenOn = seenOn;
		this.price = price;
	}
}
