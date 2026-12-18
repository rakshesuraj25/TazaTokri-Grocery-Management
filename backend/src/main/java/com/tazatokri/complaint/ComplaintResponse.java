package com.tazatokri.complaint;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

/** What customers and staff see about a complaint. The photo is fetched separately. */
public record ComplaintResponse(
		Long id,
		Long orderId,
		Long customerId,
		String customerName,
		String customerPhone,
		OrderComplaint.Status status,
		String description,
		List<Item> items,
		BigDecimal requestedAmount,
		BigDecimal approvedAmount,
		OrderComplaint.RefundMethod refundMethod,
		/** True when the order was paid online, so an approval refunds through Razorpay. */
		boolean paidOnline,
		String upiReference,
		String resolutionNote,
		LocalDateTime resolvedAt,
		LocalDateTime createdAt) {

	public record Item(Long vegetableId, String vegetable, BigDecimal quantity, BigDecimal lineTotal) {}
}
