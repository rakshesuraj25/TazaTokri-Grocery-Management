package com.tazatokri.assistant;

import java.time.LocalDateTime;

import org.springframework.data.jpa.repository.JpaRepository;

public interface AssistantLogRepository extends JpaRepository<AssistantLog, Long> {

	/** Only answered questions count towards the daily limit. */
	long countByUserIdAndOkTrueAndCreatedAtAfter(Long userId, LocalDateTime after);

	long countByCreatedAtAfter(LocalDateTime after);
}
