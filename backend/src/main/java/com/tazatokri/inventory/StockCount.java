package com.tazatokri.inventory;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** One vegetable counted on the shelf, next to what the app thought. */
@Entity
@Table(name = "stock_counts")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class StockCount {

	/** WAITING: the owner has not looked yet. REPLACED: counted again on the same day before that. */
	public enum Status {
		MATCHED, WAITING, ACCEPTED, REJECTED, REPLACED
	}

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(nullable = false)
	private Long vegetableId;

	@Column(nullable = false)
	private LocalDate countedOn;

	@Column(nullable = false)
	private LocalDateTime countedAt;

	@Column(nullable = false)
	private Long countedBy;

	@Column(nullable = false, precision = 12, scale = 3)
	private BigDecimal appQuantity;

	@Column(nullable = false, precision = 12, scale = 3)
	private BigDecimal countedQuantity;

	/** counted − app: below zero means goods are missing. */
	@Column(nullable = false, precision = 12, scale = 3)
	private BigDecimal difference;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 12)
	private Status status;

	private Long decidedBy;

	private LocalDateTime decidedAt;

	public StockCount(Long vegetableId, LocalDateTime countedAt, Long countedBy, BigDecimal appQuantity,
			BigDecimal countedQuantity) {
		this.vegetableId = vegetableId;
		this.countedOn = countedAt.toLocalDate();
		this.countedAt = countedAt;
		this.countedBy = countedBy;
		this.appQuantity = appQuantity;
		this.countedQuantity = countedQuantity;
		this.difference = countedQuantity.subtract(appQuantity);
		this.status = difference.signum() == 0 ? Status.MATCHED : Status.WAITING;
	}
}
