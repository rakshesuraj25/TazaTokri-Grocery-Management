package com.tazatokri.order;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface CustomerOrderRepository extends JpaRepository<CustomerOrder, Long> {

    @EntityGraph(attributePaths = {"items", "items.vegetable"})
    Optional<CustomerOrder> findWithDetailsByClientRef(String clientRef);

    @EntityGraph(attributePaths = {"items", "items.vegetable"})
    Optional<CustomerOrder> findWithDetailsByIdAndCustomerId(Long id, Long customerId);

    @Query(
            value = "select o.id from CustomerOrder o where o.customerId = :customerId order by o.id desc",
            countQuery = "select count(o) from CustomerOrder o where o.customerId = :customerId")
    Page<Long> findIdsByCustomerId(@Param("customerId") Long customerId, Pageable pageable);

    /** This customer's orders with at least one of these vegetables, newest first. */
    @Query("""
            select o.id from CustomerOrder o
            where o.customerId = :customerId
              and exists (select i.id from OrderItem i where i.order = o and i.vegetable.id in :vegetableIds)
            order by o.id desc
            """)
    List<Long> findIdsWithVegetables(
            @Param("customerId") Long customerId, @Param("vegetableIds") Collection<Long> vegetableIds, Pageable pageable);

    /** This customer's orders with a number like this ("50%" finds 50 and 504), newest first. */
    @Query("""
            select o.id from CustomerOrder o
            where o.customerId = :customerId and cast(o.id as string) like :number
            order by o.id desc
            """)
    List<Long> findIdsByNumberLike(
            @Param("customerId") Long customerId, @Param("number") String number, Pageable pageable);

    @EntityGraph(attributePaths = {"items", "items.vegetable"})
    Optional<CustomerOrder> findWithDetailsById(Long id);

    @Query(value = "SELECT * FROM orders WHERE id = :id FOR UPDATE", nativeQuery = true)
    Optional<CustomerOrder> findByIdForUpdate(@Param("id") Long id);

    @EntityGraph(attributePaths = {"items", "items.vegetable"})
    List<CustomerOrder> findByDeliveryDateOrderByIdDesc(LocalDate date);

    @EntityGraph(attributePaths = {"items", "items.vegetable"})
    List<CustomerOrder> findByDeliveryDateAndStatusOrderByIdDesc(LocalDate date, OrderStatus status);

    long countByDeliveryDateLessThanEqualAndStatusIn(LocalDate date, java.util.Collection<OrderStatus> statuses);

    /** Everything that still needs work, whatever its day; the earliest delivery first. */
    @EntityGraph(attributePaths = {"items", "items.vegetable"})
    List<CustomerOrder> findByStatusInOrderByDeliveryDateAscIdAsc(java.util.Collection<OrderStatus> statuses);

    @EntityGraph(attributePaths = {"items", "items.vegetable"})
    List<CustomerOrder> findByTokenDateAndDailyTokenOrderByIdDesc(LocalDate tokenDate, String dailyToken);

    @EntityGraph(attributePaths = {"items", "items.vegetable"})
    List<CustomerOrder> findByTokenDateBetweenAndTokenNumberIsNotNullOrderByTokenDateDescTokenNumberDesc(
            LocalDate from, LocalDate to);
    
    @EntityGraph(attributePaths = {"items", "items.vegetable"})
    List<CustomerOrder> findWithDetailsByIdIn(Collection<Long> ids);
    
    @Query("""
            select o.id from CustomerOrder o
            where o.status = com.tazatokri.order.OrderStatus.PENDING_PAYMENT
              and o.createdAt < :before
            order by o.id
            """)
     List<Long> findExpiredPendingIds(@Param("before") LocalDateTime before);

    boolean existsByCustomerIdAndStatus(Long customerId, OrderStatus status);

    /** Cash orders of this customer that are still on their way. */
    @Query("""
            select sum(o.estimatedTotal) from CustomerOrder o
            where o.customerId = :customerId
              and o.paymentMethod = com.tazatokri.order.OrderPaymentMethod.COD
              and o.status not in (com.tazatokri.order.OrderStatus.CANCELLED, com.tazatokri.order.OrderStatus.DELIVERED)
            """)
    BigDecimal openCashTotal(@Param("customerId") Long customerId);

    /** Every order placed in the period, whatever its status (missed-sales report). */
    @EntityGraph(attributePaths = {"items", "items.vegetable"})
    @Query("""
            select o from CustomerOrder o
            where o.createdAt >= :from and o.createdAt < :to
            order by o.id
            """)
    List<CustomerOrder> findAllCreatedBetween(@Param("from") LocalDateTime from, @Param("to") LocalDateTime to);

    @EntityGraph(attributePaths = {"items", "items.vegetable"})
    @Query("""
            select o from CustomerOrder o
            where o.createdAt >= :from and o.createdAt < :to
              and o.status not in (com.tazatokri.order.OrderStatus.CANCELLED, com.tazatokri.order.OrderStatus.PENDING_PAYMENT)
            order by o.id desc
            """)
    List<CustomerOrder> findValidOrdersBetween(@Param("from") LocalDateTime from, @Param("to") LocalDateTime to);

    @Query("""
            select o from CustomerOrder o
            where o.createdAt >= :from and o.createdAt < :to
              and o.status not in (com.tazatokri.order.OrderStatus.CANCELLED, com.tazatokri.order.OrderStatus.PENDING_PAYMENT)
            order by o.id desc
            """)
    List<CustomerOrder> findRecentValidOrders(@Param("from") LocalDateTime from, @Param("to") LocalDateTime to, Pageable pageable);

    interface StatusSummary {
        OrderStatus getStatus();
        Long getCnt();
        BigDecimal getTotal();
    }

    @Query("""
            select o.status as status, count(o) as cnt,
                   coalesce(sum(coalesce(o.finalTotal, o.estimatedTotal)), 0) as total
            from CustomerOrder o
            where o.createdAt >= :from and o.createdAt < :to
            group by o.status
            """)
    List<StatusSummary> summarizeByStatusBetween(@Param("from") LocalDateTime from, @Param("to") LocalDateTime to);

    interface DailyOrderSummary {
        Object getDay();
        Long getCnt();
        BigDecimal getTotal();
    }

    @Query("""
            select function('date', o.createdAt) as day, count(o) as cnt,
                   coalesce(sum(coalesce(o.finalTotal, o.estimatedTotal)), 0) as total
            from CustomerOrder o
            where o.createdAt >= :from and o.createdAt < :to
              and o.status not in (com.tazatokri.order.OrderStatus.CANCELLED, com.tazatokri.order.OrderStatus.PENDING_PAYMENT)
            group by function('date', o.createdAt)
            """)
    List<DailyOrderSummary> summarizeDailyValidOrdersBetween(@Param("from") LocalDateTime from, @Param("to") LocalDateTime to);

    interface OrderItemSummary {
        Long getVegetableId();
        String getName();
        BigDecimal getQty();
        BigDecimal getRevenue();
    }

    @Query("""
            select i.vegetable.id as vegetableId, i.vegetable.nameEn as name,
                   coalesce(sum(coalesce(i.actualQuantity, i.quantity)), 0) as qty,
                   coalesce(sum(coalesce(i.finalLineTotal, i.estimatedLineTotal)), 0) as revenue
            from OrderItem i
            where i.order.createdAt >= :from and i.order.createdAt < :to
              and i.order.status not in (com.tazatokri.order.OrderStatus.CANCELLED, com.tazatokri.order.OrderStatus.PENDING_PAYMENT)
            group by i.vegetable.id, i.vegetable.nameEn
            """)
    List<OrderItemSummary> summarizeValidOrderItemsBetween(@Param("from") LocalDateTime from, @Param("to") LocalDateTime to);

    interface OrderItemDemand {
        Long getVegetableId();
        Long getOrderCount();
        BigDecimal getQty();
    }

    @Query("""
            select i.vegetable.id as vegetableId,
                   count(distinct i.order.id) as orderCount,
                   coalesce(sum(coalesce(i.actualQuantity, i.quantity)), 0) as qty
            from OrderItem i
            where i.order.createdAt >= :from and i.order.createdAt < :to
              and i.order.status not in (com.tazatokri.order.OrderStatus.CANCELLED, com.tazatokri.order.OrderStatus.PENDING_PAYMENT)
            group by i.vegetable.id
            """)
    List<OrderItemDemand> summarizeValidOrderDemandBetween(@Param("from") LocalDateTime from, @Param("to") LocalDateTime to);

    interface DaySold {
        Long getVegetableId();
        LocalDate getDay();
        BigDecimal getQty();
        BigDecimal getMoney();
    }

    @Query("""
            select i.vegetable.id as vegetableId, cast(i.order.createdAt as LocalDate) as day,
                   sum(coalesce(i.actualQuantity, i.quantity)) as qty,
                   sum(coalesce(i.finalLineTotal, i.estimatedLineTotal)) as money
            from OrderItem i
            where i.order.createdAt >= :from and i.order.createdAt < :to
              and i.order.status not in (com.tazatokri.order.OrderStatus.CANCELLED, com.tazatokri.order.OrderStatus.PENDING_PAYMENT)
            group by i.vegetable.id, cast(i.order.createdAt as LocalDate)
            """)
    List<DaySold> soldPerDay(@Param("from") LocalDateTime from, @Param("to") LocalDateTime to);

    interface CustomerOrderMetrics {
        Long getCustomerId();
        Long getTotalOrders();
        BigDecimal getTotalSpend();
        LocalDateTime getFirstOrderAt();
        LocalDateTime getLastOrderAt();
    }

    @Query("""
            select o.customerId as customerId,
                   count(o) as totalOrders,
                   coalesce(sum(coalesce(o.finalTotal, o.estimatedTotal)), 0) as totalSpend,
                   min(o.createdAt) as firstOrderAt,
                   max(o.createdAt) as lastOrderAt
            from CustomerOrder o
            where o.status not in (com.tazatokri.order.OrderStatus.CANCELLED, com.tazatokri.order.OrderStatus.PENDING_PAYMENT)
            group by o.customerId
            """)
    List<CustomerOrderMetrics> summarizeCustomerOrderMetrics();

    /** Phase 5.4: when each customer ordered (any order that was not cancelled or left unpaid). */
    interface CustomerOrderTime {
        Long getCustomerId();
        LocalDateTime getCreatedAt();
    }

    @Query("""
            select o.customerId as customerId, o.createdAt as createdAt
            from CustomerOrder o
            where o.createdAt >= :from and o.customerId is not null
              and o.status not in (com.tazatokri.order.OrderStatus.CANCELLED, com.tazatokri.order.OrderStatus.PENDING_PAYMENT)
            """)
    List<CustomerOrderTime> findOrderTimesSince(@Param("from") LocalDateTime from);
}
