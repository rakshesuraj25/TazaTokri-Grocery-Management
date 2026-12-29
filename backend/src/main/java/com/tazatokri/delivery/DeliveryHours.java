package com.tazatokri.delivery;

import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** The hours of the morning and the evening delivery round. There is only one row. */
@Entity
@Table(name = "delivery_hours")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class DeliveryHours {

	public static final long ONLY_ID = 1L;

	@Id
	private Long id;

	/** Off: customers see only the day, as before. */
	@Column(nullable = false)
	private boolean shown;

	@Column(name = "morning_from", nullable = false, length = 5)
	private String morningFrom;

	@Column(name = "morning_to", nullable = false, length = 5)
	private String morningTo;

	@Column(name = "evening_from", nullable = false, length = 5)
	private String eveningFrom;

	@Column(name = "evening_to", nullable = false, length = 5)
	private String eveningTo;

	@Column(name = "updated_at", nullable = false)
	private LocalDateTime updatedAt;

	public DeliveryHours(DeliveryHoursService.Hours hours, LocalDateTime updatedAt) {
		this.id = ONLY_ID;
		this.shown = hours.shown();
		this.morningFrom = hours.morningFrom();
		this.morningTo = hours.morningTo();
		this.eveningFrom = hours.eveningFrom();
		this.eveningTo = hours.eveningTo();
		this.updatedAt = updatedAt;
	}
}
