package com.tazatokri.catalog;

import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** One switch of a vegetable on or off for sale. Written once, never changed. */
@Entity
@Table(name = "vegetable_availability_changes")
@Getter
@NoArgsConstructor
public class AvailabilityChange {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "vegetable_id", nullable = false, updatable = false)
    private Long vegetableId;

    @Column(nullable = false, updatable = false)
    private boolean available;

    @Column(name = "changed_at", nullable = false, updatable = false)
    private LocalDateTime changedAt;

    public AvailabilityChange(Long vegetableId, boolean available, LocalDateTime changedAt) {
        this.vegetableId = vegetableId;
        this.available = available;
        this.changedAt = changedAt;
    }
}
