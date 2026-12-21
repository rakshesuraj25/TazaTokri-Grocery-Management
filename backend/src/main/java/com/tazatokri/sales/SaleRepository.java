package com.tazatokri.sales;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import jakarta.persistence.LockModeType;

public interface SaleRepository extends JpaRepository<Sale, Long> {

	@EntityGraph(attributePaths = { "items", "items.vegetable" })
	Optional<Sale> findWithDetailsById(Long id);

	@EntityGraph(attributePaths = { "items", "items.vegetable" })
	Optional<Sale> findWithDetailsByClientRef(String clientRef);

	@EntityGraph(attributePaths = { "items", "items.vegetable" })
	List<Sale> findByCreatedAtGreaterThanEqualAndCreatedAtLessThanOrderByIdDesc(LocalDateTime from, LocalDateTime to);

	/** Locks the bill, so two owners cancelling at once return its stock only once. */
	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("select s from Sale s where s.id = :id")
	Optional<Sale> findByIdForUpdate(@Param("id") Long id);

	/** Read straight from the table so the sales module does not depend on the reports module. */
	@Query(value = "select count(*) from cash_closings where closing_date = :day", nativeQuery = true)
	long countCashClosingsOn(@Param("day") java.time.LocalDate day);
	
    interface PaymentSummary {
        SalePaymentMethod getMethod();
        Long getBills();
        BigDecimal getTotal();
    }

    @Query("""
           select s.paymentMethod as method, count(s) as bills, sum(s.totalAmount) as total
           from Sale s
           where s.createdAt >= :from and s.createdAt < :to
             and s.status = com.tazatokri.sales.SaleStatus.COMPLETED
           group by s.paymentMethod
           """)
    List<PaymentSummary> summarizeByPayment(@Param("from") LocalDateTime from,
                                            @Param("to") LocalDateTime to);

    interface DailySaleSummary {
        Object getDay();
        Long getBills();
        BigDecimal getTotal();
    }

    @Query("""
           select function('date', s.createdAt) as day, count(s) as bills,
                  coalesce(sum(s.totalAmount), 0) as total
           from Sale s
           where s.createdAt >= :from and s.createdAt < :to
             and s.status = com.tazatokri.sales.SaleStatus.COMPLETED
           group by function('date', s.createdAt)
           """)
    List<DailySaleSummary> summarizeDailySalesBetween(@Param("from") LocalDateTime from,
                                                      @Param("to") LocalDateTime to);
}