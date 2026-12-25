package com.tazatokri.order;

import java.time.Clock;
import java.time.LocalDateTime;
import java.util.EnumMap;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.tazatokri.common.InvalidOrderStateException;
import com.tazatokri.delivery.DeliveryRules;
import com.tazatokri.push.PushService;

/**
 * Validates controlled order lifecycle transitions and records an immutable audit trail
 * across ORDER, PAYMENT, and DELIVERY status dimensions.
 */
@Service
public class OrderLifecycleAuditService {

    public record OrderHistoryResponse(
            Long id,
            Long orderId,
            String dailyToken,
            String dimension,
            String previousStatus,
            String newStatus,
            Long actorUserId,
            String actorPhone,
            String actorRole,
            String reason,
            LocalDateTime createdAt) {

        static OrderHistoryResponse from(OrderStatusHistory h) {
            return new OrderHistoryResponse(
                    h.getId(),
                    h.getOrderId(),
                    h.getDailyToken(),
                    h.getDimension(),
                    h.getPreviousStatus(),
                    h.getNewStatus(),
                    h.getActorUserId(),
                    h.getActorPhone(),
                    h.getActorRole(),
                    h.getReason(),
                    h.getCreatedAt());
        }
    }

    private static final Map<OrderStatus, Set<OrderStatus>> ALLOWED_ORDER_TRANSITIONS;

    static {
        Map<OrderStatus, Set<OrderStatus>> map = new EnumMap<>(OrderStatus.class);
        map.put(OrderStatus.PENDING_PAYMENT, EnumSet.of(OrderStatus.PLACED, OrderStatus.CANCELLED));
        map.put(OrderStatus.PLACED, EnumSet.of(OrderStatus.CONFIRMED, OrderStatus.CANCELLED));
        map.put(OrderStatus.CONFIRMED, EnumSet.of(OrderStatus.PACKED, OrderStatus.CANCELLED));
        map.put(OrderStatus.PACKED, EnumSet.of(OrderStatus.OUT_FOR_DELIVERY, OrderStatus.CANCELLED));
        map.put(OrderStatus.OUT_FOR_DELIVERY, EnumSet.of(OrderStatus.DELIVERED, OrderStatus.PACKED));
        map.put(OrderStatus.DELIVERED, EnumSet.noneOf(OrderStatus.class));
        map.put(OrderStatus.CANCELLED, EnumSet.noneOf(OrderStatus.class));
        ALLOWED_ORDER_TRANSITIONS = Map.copyOf(map);
    }

    private final OrderStatusHistoryRepository historyRepo;
    private final Clock clock;

    @Autowired
    public OrderLifecycleAuditService(OrderStatusHistoryRepository historyRepo, Clock clock) {
        this.historyRepo = historyRepo;
        this.clock = clock != null ? clock : Clock.system(DeliveryRules.IST);
    }

    public OrderLifecycleAuditService(OrderStatusHistoryRepository historyRepo) {
        this(historyRepo, Clock.system(DeliveryRules.IST));
    }

    /** Phone alerts. Optional, so tests without them keep working. */
    private PushService push;

    @Autowired(required = false)
    public void setPush(PushService push) {
        this.push = push;
    }

    public static void validateOrderTransition(OrderStatus from, OrderStatus to) {
        if (from == null) {
            return;
        }
        Set<OrderStatus> allowed = ALLOWED_ORDER_TRANSITIONS.getOrDefault(from, EnumSet.noneOf(OrderStatus.class));
        if (!allowed.contains(to)) {
            throw new InvalidOrderStateException(
                    "Invalid order transition from " + from + " to " + to);
        }
    }

    @Transactional
    public void recordTransition(
            CustomerOrder order,
            String dimension,
            String previousStatus,
            String newStatus,
            Long actorUserId,
            String actorPhone,
            String actorRole,
            String reason) {
        if (order == null || order.getId() == null || newStatus == null) {
            return;
        }
        if (previousStatus != null && previousStatus.equals(newStatus)) {
            return;
        }
        String trimmedReason = (reason == null || reason.isBlank()) ? null
                : (reason.trim().length() > 255 ? reason.trim().substring(0, 255) : reason.trim());
        historyRepo.save(new OrderStatusHistory(
                order.getId(),
                order.getDailyToken(),
                dimension,
                previousStatus,
                newStatus,
                actorUserId,
                actorPhone,
                actorRole,
                trimmedReason,
                LocalDateTime.now(clock.withZone(DeliveryRules.IST))));
        if (push != null && "ORDER".equals(dimension)) {
            push.orderMoved(order, previousStatus, newStatus);
        }
    }

    @Transactional(readOnly = true)
    public List<OrderHistoryResponse> historyForOrder(Long orderId) {
        return historyRepo.findByOrderIdOrderByCreatedAtAscIdAsc(orderId).stream()
                .map(OrderHistoryResponse::from)
                .toList();
    }
}
