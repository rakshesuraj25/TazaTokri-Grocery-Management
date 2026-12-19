package com.tazatokri.order;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface DailyOrderCounterRepository extends JpaRepository<DailyOrderCounter, DailyOrderCounter.CounterId> {

    @Modifying
    @Query(value = """
            INSERT INTO daily_order_counters (business_date, branch_code, last_token_number, updated_at)
            VALUES (:businessDate, :branchCode, 0, :updatedAt)
            ON DUPLICATE KEY UPDATE last_token_number = last_token_number
            """, nativeQuery = true)
    void ensureCounterRow(
            @Param("businessDate") String businessDate,
            @Param("branchCode") String branchCode,
            @Param("updatedAt") LocalDateTime updatedAt);

    @Query(value = """
            SELECT * FROM daily_order_counters
            WHERE business_date = :businessDate AND branch_code = :branchCode
            FOR UPDATE
            """, nativeQuery = true)
    Optional<DailyOrderCounter> lockCounter(
            @Param("businessDate") String businessDate,
            @Param("branchCode") String branchCode);

    @Modifying
    @Query(value = """
            UPDATE daily_order_counters
            SET last_token_number = :nextNumber, updated_at = :updatedAt
            WHERE business_date = :businessDate AND branch_code = :branchCode
            """, nativeQuery = true)
    int updateTokenNumber(
            @Param("businessDate") String businessDate,
            @Param("branchCode") String branchCode,
            @Param("nextNumber") int nextNumber,
            @Param("updatedAt") LocalDateTime updatedAt);
}
