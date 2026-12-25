package com.tazatokri.sales;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * A counter bill made while there was no internet.
 *
 * @param soldAt when it was sold, by the clock of the phone or computer
 * @param today  the owner's choice when that day's cash is already closed: count the bill today instead
 */
public record OfflineSaleRequest(
		@NotBlank @Size(max = 40) String clientRef,
		@NotNull SalePaymentMethod paymentMethod,
		@NotNull Instant soldAt,
		boolean today,
		@NotEmpty @Size(max = 100) @Valid List<Item> items) {

	/** @param unitPrice the price the customer paid; it must have been a price of the shop at that time */
	public record Item(@NotNull Long vegetableId,
			@NotNull @DecimalMin("0.001") @Digits(integer = 9, fraction = 3) BigDecimal quantity,
			@NotNull @DecimalMin("0.01") @Digits(integer = 8, fraction = 2) BigDecimal unitPrice) {}
}
