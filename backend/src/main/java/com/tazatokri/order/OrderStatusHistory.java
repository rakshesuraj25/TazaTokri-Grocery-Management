package com.tazatokri.order;

import java.time.LocalDateTime;

import org.hibernate.annotations.Immutable;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "order_status_history",
       indexes = @Index(name = "idx_order_history_order", columnList = "order_id, created_at"))
@Immutable
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class OrderStatusHistory {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "order_id", nullable = false, updatable = false)
    private Long orderId;

    @Column(name = "daily_token", length = 16, updatable = false)
    private String dailyToken;

    @Column(name = "dimension", nullable = false, length = 20, updatable = false)
    private String dimension;

    @Column(name = "previous_status", length = 30, updatable = false)
    private String previousStatus;

    @Column(name = "new_status", nullable = false, length = 30, updatable = false)
    private String newStatus;

    @Column(name = "actor_user_id", updatable = false)
    private Long actorUserId;

    @Column(name = "actor_phone", length = 20, updatable = false)
    private String actorPhone;

    @Column(name = "actor_role", length = 20, updatable = false)
    private String actorRole;

    @Column(name = "reason", length = 255, updatable = false)
    private String reason;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    public OrderStatusHistory(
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
        this.orderId = orderId;
        this.dailyToken = dailyToken;
        this.dimension = dimension;
        this.previousStatus = previousStatus;
        this.newStatus = newStatus;
        this.actorUserId = actorUserId;
        this.actorPhone = actorPhone;
        this.actorRole = actorRole;
        this.reason = reason;
        this.createdAt = createdAt;
    }
}
