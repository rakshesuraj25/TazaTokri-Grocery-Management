package com.tazatokri.catalog;

import java.time.LocalDateTime;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AvailabilityChangeRepository extends JpaRepository<AvailabilityChange, Long> {

    /** Switches before {@code to}, oldest first: enough to know each item's state at any moment of a period. */
    @Query("SELECT c FROM AvailabilityChange c WHERE c.changedAt < :to ORDER BY c.vegetableId, c.changedAt, c.id")
    List<AvailabilityChange> findAllBefore(@Param("to") LocalDateTime to);
}
