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

/** Phase 5.7: one question to the assistant. Phone numbers and long digit runs are masked before saving. */
@Entity
@Table(name = "assistant_log")
@Getter
@Setter
@NoArgsConstructor
public class AssistantLog {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(name = "created_at", nullable = false)
	private LocalDateTime createdAt;

	@Column(name = "user_id")
	private Long userId;

	@Column(nullable = false, length = 20)
	private String role;

	@Column(nullable = false, length = 400)
	private String question;

	@Column(nullable = false, length = 500)
	private String tools = "";

	@Column(nullable = false)
	private boolean ok;

	@Column(length = 200)
	private String error;

	@Column(name = "duration_ms", nullable = false)
	private int durationMs;
}
