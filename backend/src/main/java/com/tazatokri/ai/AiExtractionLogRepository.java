package com.tazatokri.ai;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

public interface AiExtractionLogRepository extends JpaRepository<AiExtractionLog, Long> {

	/** The newest photos that a person has checked. */
	List<AiExtractionLog> findTop20BySourceTypeAndLinesCheckedNotNullOrderByIdDesc(String sourceType);
}
