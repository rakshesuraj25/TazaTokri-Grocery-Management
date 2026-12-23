package com.tazatokri.assistant;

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

/** Phase 5.9: the AI's note on how each vegetable did in a month, in one language. */
@Entity
@Table(name = "product_health_notes")
@Getter
@Setter
@NoArgsConstructor
public class ProductHealthNote {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(nullable = false, length = 7)
	private String month;

	@Column(nullable = false, length = 5)
	private String lang;

	@Column(nullable = false, length = 4000)
	private String body;

	@Column(name = "created_at", nullable = false)
	private LocalDateTime createdAt;
}
