package com.tazatokri.assistant;

import java.time.LocalDate;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

public interface MorningMessageRepository extends JpaRepository<MorningMessage, Long> {

	Optional<MorningMessage> findByMessageDate(LocalDate messageDate);
}
