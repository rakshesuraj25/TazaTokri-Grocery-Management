package com.tazatokri.delivery;

import java.math.BigDecimal;
import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** Persisted owner settings (single row). Delivery PIN codes are stored separately. */
@Entity
@Table(name = "store_settings")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class StoreSettings {

    public static final long SINGLETON_ID = 1L;

    @Id
    private Long id;

    @Column(name = "min_order", nullable = false, precision = 10, scale = 2)
    private BigDecimal minOrder;

    @Column(name = "delivery_fee", nullable = false, precision = 10, scale = 2)
    private BigDecimal deliveryFee;

    @Column(name = "free_above", nullable = false, precision = 10, scale = 2)
    private BigDecimal freeAbove;

    @Column(name = "cutoff_time", nullable = false, length = 5)
    private String cutoffTime;

    @Column(name = "store_open", nullable = false)
    private boolean storeOpen;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    public StoreSettings(BigDecimal minOrder, BigDecimal deliveryFee, BigDecimal freeAbove,
                         String cutoffTime, boolean storeOpen) {
        this.id = SINGLETON_ID;
        this.minOrder = minOrder;
        this.deliveryFee = deliveryFee;
        this.freeAbove = freeAbove;
        this.cutoffTime = cutoffTime;
        this.storeOpen = storeOpen;
        this.updatedAt = LocalDateTime.now();
    }
}
