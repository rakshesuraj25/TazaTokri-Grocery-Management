package com.tazatokri.complaint;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.LinkedHashSet;
import java.util.Set;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** A customer's report of bad or missing items in a delivered order. */
@Entity
@Table(name = "order_complaints")
@Getter
@Setter
@NoArgsConstructor
public class OrderComplaint {

	public enum Status { OPEN, APPROVED, REJECTED }

	/** How an approved refund reaches the customer. */
	public enum RefundMethod { RAZORPAY, UPI_MANUAL }

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(name = "order_id", nullable = false)
	private Long orderId;

	@Column(name = "customer_id", nullable = false)
	private Long customerId;

	@Column(nullable = false, length = 16)
	@jakarta.persistence.Enumerated(jakarta.persistence.EnumType.STRING)
	private Status status = Status.OPEN;

	@Column(nullable = false, length = 500)
	private String description;

	@Column(name = "requested_amount", nullable = false, precision = 10, scale = 2)
	private BigDecimal requestedAmount;

	@Column(name = "photo_storage_provider", nullable = false, length = 30)
	private String photoStorageProvider;

	@Column(name = "photo_storage_key", nullable = false, length = 255)
	private String photoStorageKey;

	@Column(name = "photo_mime_type", nullable = false, length = 50)
	private String photoMimeType;

	@Column(name = "photo_sha256", nullable = false, length = 64)
	private String photoSha256;

	@Column(name = "approved_amount", precision = 10, scale = 2)
	private BigDecimal approvedAmount;

	@Column(name = "refund_method", length = 16)
	@jakarta.persistence.Enumerated(jakarta.persistence.EnumType.STRING)
	private RefundMethod refundMethod;

	@Column(name = "upi_reference", length = 100)
	private String upiReference;

	@Column(name = "resolution_note", length = 255)
	private String resolutionNote;

	@Column(name = "resolved_by")
	private Long resolvedBy;

	@Column(name = "resolved_at")
	private LocalDateTime resolvedAt;

	@Column(name = "created_at", nullable = false)
	private LocalDateTime createdAt;

	@ElementCollection(fetch = FetchType.EAGER)
	@CollectionTable(name = "order_complaint_items", joinColumns = @JoinColumn(name = "complaint_id"))
	@Column(name = "order_item_id", nullable = false)
	private Set<Long> orderItemIds = new LinkedHashSet<>();
}
