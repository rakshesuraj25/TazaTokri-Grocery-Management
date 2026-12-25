package com.tazatokri.assistant;

import java.time.LocalDate;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

public interface PriceSuggestionDayRepository extends JpaRepository<PriceSuggestionDay, Long> {

	Optional<PriceSuggestionDay> findBySuggestionDate(LocalDate date);
}
