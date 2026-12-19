package com.tazatokri.order;

import java.io.Serializable;
import java.time.LocalDate;
import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.EqualsAndHashCode;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "daily_order_counters")
@IdClass(DailyOrderCounter.CounterId.class)
@Getter
@Setter
@NoArgsConstructor
public class DailyOrderCounter {

    @Id
    @Column(name = "business_date", nullable = false)
    private LocalDate businessDate;

    @Id
    @Column(name = "branch_code", nullable = false, length = 32)
    private String branchCode = "DEFAULT";

    @Column(name = "last_token_number", nullable = false)
    private int lastTokenNumber = 0;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    public DailyOrderCounter(LocalDate businessDate, String branchCode, int lastTokenNumber, LocalDateTime updatedAt) {
        this.businessDate = businessDate;
        this.branchCode = branchCode;
        this.lastTokenNumber = lastTokenNumber;
        this.updatedAt = updatedAt;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @EqualsAndHashCode
    public static class CounterId implements Serializable {
        private LocalDate businessDate;
        private String branchCode;
    }
}
