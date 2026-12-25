package com.tazatokri.assistant;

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

/** One morning's message: the numbers (JSON) and, when the AI could write them, sentences in three languages. */
@Entity
@Table(name = "morning_messages")
@Getter
@Setter
@NoArgsConstructor
public class MorningMessage {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(name = "message_date", nullable = false, unique = true)
	private LocalDate messageDate;

	@Column(nullable = false, columnDefinition = "TEXT")
	private String facts;

	@Column(name = "text_en", length = 1500)
	private String textEn;

	@Column(name = "text_mr", length = 1500)
	private String textMr;

	@Column(name = "text_hi", length = 1500)
	private String textHi;

	@Column(name = "created_at", nullable = false)
	private LocalDateTime createdAt;
}
