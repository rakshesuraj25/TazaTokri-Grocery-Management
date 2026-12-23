package com.tazatokri.assistant;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

public interface ProductHealthNoteRepository extends JpaRepository<ProductHealthNote, Long> {

	Optional<ProductHealthNote> findByMonthAndLang(String month, String lang);
}
