package com.tazatokri.complaint;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import jakarta.persistence.LockModeType;

public interface OrderComplaintRepository extends JpaRepository<OrderComplaint, Long> {

	Optional<OrderComplaint> findByOrderId(Long orderId);

	List<OrderComplaint> findByStatusOrderByCreatedAtDescIdDesc(OrderComplaint.Status status);

	long countByStatus(OrderComplaint.Status status);

	List<OrderComplaint> findTop100ByOrderByCreatedAtDescIdDesc();

	List<OrderComplaint> findByCreatedAtGreaterThanEqualAndCreatedAtLessThan(java.time.LocalDateTime from,
			java.time.LocalDateTime to);

	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("select c from OrderComplaint c where c.id = :id")
	Optional<OrderComplaint> findByIdForUpdate(@Param("id") Long id);
}
