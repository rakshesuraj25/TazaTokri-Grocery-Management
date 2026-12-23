package com.tazatokri.mandi;

import java.math.BigDecimal;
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

/** Phase 5.6: one wholesale price line from a mandi price file. Rupees per quintal (100 kg). */
@Entity
@Table(name = "mandi_prices")
@Getter
@Setter
@NoArgsConstructor
public class MandiPrice {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(name = "price_date", nullable = false)
	private LocalDate priceDate;

	@Column(nullable = false, length = 150)
	private String market;

	@Column(nullable = false, length = 150)
	private String commodity;

	@Column(nullable = false, length = 150)
	private String variety = "";

	@Column(name = "min_price", precision = 10, scale = 2)
	private BigDecimal minPrice;

	@Column(name = "max_price", precision = 10, scale = 2)
	private BigDecimal maxPrice;

	@Column(name = "modal_price", nullable = false, precision = 10, scale = 2)
	private BigDecimal modalPrice;

	@Column(name = "uploaded_at", nullable = false)
	private LocalDateTime uploadedAt;
}
