package com.tazatokri.delivery;

import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

@Entity
@Table(name = "delivery_serviceability_state")
public class DeliveryServiceabilityState {

    public static final long SINGLETON_ID = 1L;

    @Id
    private Long id = SINGLETON_ID;

    @Column(nullable = false)
    private boolean initialized = true;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    protected DeliveryServiceabilityState() {}

    public DeliveryServiceabilityState(Long id, boolean initialized) {
        this.id = id;
        this.initialized = initialized;
    }

    @PrePersist
    void onCreate() {
        this.updatedAt = LocalDateTime.now();
    }

    @PreUpdate
    void onUpdate() {
        this.updatedAt = LocalDateTime.now();
    }

    public Long getId() {
        return id;
    }

    public boolean isInitialized() {
        return initialized;
    }

    public void setInitialized(boolean initialized) {
        this.initialized = initialized;
    }

    public LocalDateTime getUpdatedAt() {
        return updatedAt;
    }
}
