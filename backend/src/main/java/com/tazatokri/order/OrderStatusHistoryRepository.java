package com.tazatokri.order;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

public interface OrderStatusHistoryRepository extends JpaRepository<OrderStatusHistory, Long> {

    List<OrderStatusHistory> findByOrderIdOrderByCreatedAtAscIdAsc(Long orderId);

    List<OrderStatusHistory> findByOrderIdInAndDimensionAndNewStatus(java.util.Collection<Long> orderIds,
            String dimension, String newStatus);
}
