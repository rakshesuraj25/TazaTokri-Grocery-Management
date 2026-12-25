package com.tazatokri.shop;

import java.math.BigDecimal;
import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

/** Limits the owner sets (single row). A new row changes nothing: every limit starts switched off. */
@Entity
@Table(name = "shop_rules")
@Getter
@Setter
public class ShopRules {

	public static final long SINGLETON_ID = 1L;

	@Id
	private Long id = SINGLETON_ID;

	/** Stock kept for the counter: never offered online. One number for each unit. */
	@Column(nullable = false, precision = 9, scale = 3)
	private BigDecimal keepKg = BigDecimal.ZERO;

	@Column(nullable = false, precision = 9, scale = 3)
	private BigDecimal keepBunch = BigDecimal.ZERO;

	@Column(nullable = false, precision = 9, scale = 3)
	private BigDecimal keepPiece = BigDecimal.ZERO;

	/** Work out prices with each vegetable's own wastage instead of the same percent for all. */
	@Column(nullable = false)
	private boolean useRealWastage;

	/** The most a customer may order with cash before the first delivered order. 0 = no limit. */
	@Column(nullable = false, precision = 10, scale = 2)
	private BigDecimal firstCashLimit = BigDecimal.ZERO;

	@Column(nullable = false)
	private LocalDateTime updatedAt;
}
