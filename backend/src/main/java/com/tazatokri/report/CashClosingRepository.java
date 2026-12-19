package com.tazatokri.report;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

public interface CashClosingRepository extends JpaRepository<CashClosing, Long> {

    Optional<CashClosing> findByClosingDate(LocalDate closingDate);

    boolean existsByClosingDate(LocalDate closingDate);

    List<CashClosing> findAllByOrderByClosingDateDesc();
}
