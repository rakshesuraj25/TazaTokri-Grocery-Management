package com.tazatokri.delivery;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface DeliveryAttemptRepository extends JpaRepository<DeliveryAttempt, Long> {

	Optional<DeliveryAttempt> findFirstByOrderIdAndStatusIn(Long orderId, Collection<DeliveryStatus> statuses);

	Optional<DeliveryAttempt> findFirstByOrderIdOrderByIdDesc(Long orderId);

	List<DeliveryAttempt> findByOrderIdInOrderByIdAsc(Collection<Long> orderIds);

	List<DeliveryAttempt> findByDeliveryUserIdAndStatusInOrderByIdAsc(Long userId, Collection<DeliveryStatus> statuses);

	List<DeliveryAttempt> findByOrderIdOrderByIdAsc(Long orderId);

	List<DeliveryAttempt> findByDeliveryUserIdOrderByIdDesc(Long deliveryUserId, Pageable pageable);

	List<DeliveryAttempt> findByDeliveryUserIdAndStatusInAndFinishedAtGreaterThanEqualOrderByFinishedAtDesc(
			Long deliveryUserId, Collection<DeliveryStatus> statuses, java.time.LocalDateTime from);

	/** Packed orders up to this day that no rider has yet. */
	@Query("""
			select count(o) from CustomerOrder o
			where o.deliveryDate <= :day and o.status = com.tazatokri.order.OrderStatus.PACKED
			  and not exists (select a.id from DeliveryAttempt a where a.orderId = o.id
			      and a.status in (com.tazatokri.delivery.DeliveryStatus.ASSIGNED,
			                       com.tazatokri.delivery.DeliveryStatus.OUT_FOR_DELIVERY))
			""")
	long countPackedWithoutRider(@Param("day") java.time.LocalDate day);

	interface RiderStatusCount {
		Long getDeliveryUserId();
		DeliveryStatus getStatus();
		Long getCnt();
	}

	@Query("""
			select d.deliveryUserId as deliveryUserId, d.status as status, count(d) as cnt
			from DeliveryAttempt d
			group by d.deliveryUserId, d.status
			""")
	List<RiderStatusCount> summarizeStatusByRider();
}
