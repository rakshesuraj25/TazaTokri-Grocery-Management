package com.tazatokri.order;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "orders",
       uniqueConstraints = {
           @UniqueConstraint(name = "uk_orders_client_ref", columnNames = "client_ref"),
           @UniqueConstraint(name = "uk_orders_daily_token", columnNames = {"token_date", "branch_code", "token_number"})
       },
       indexes = {
           @Index(name = "idx_orders_customer", columnList = "customer_id, id"),
           @Index(name = "idx_orders_status_date", columnList = "status, delivery_date"),
           @Index(name = "idx_orders_token_lookup", columnList = "token_date, daily_token")
       })
@Getter @Setter
public class CustomerOrder {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "client_ref", nullable = false, length = 40)
    private String clientRef;

    @Column(name = "token_date")
    private LocalDate tokenDate;

    @Column(name = "branch_code", nullable = false, length = 32)
    private String branchCode = "DEFAULT";

    @Column(name = "token_number")
    private Integer tokenNumber;

    @Column(name = "daily_token", length = 16)
    private String dailyToken;

    @Column(name = "customer_id", nullable = false)
    private Long customerId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private OrderStatus status;

    @Enumerated(EnumType.STRING)
    @Column(name = "payment_status", nullable = false, length = 20)
    private OrderPaymentStatus paymentStatus = OrderPaymentStatus.PENDING;

    @Enumerated(EnumType.STRING)
    @Column(name = "delivery_status", nullable = false, length = 25)
    private OrderDeliveryStatus deliveryStatus = OrderDeliveryStatus.PENDING;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private OrderPaymentMethod paymentMethod;

    @Column(nullable = false)
    private LocalDate deliveryDate;

    /** The hours promised when the order was placed, such as 17:00. Null: only the day was promised. */
    @Column(name = "delivery_from", length = 5)
    private String deliveryFrom;

    @Column(name = "delivery_to", length = 5)
    private String deliveryTo;

    @Column(nullable = false, length = 500)
    private String deliveryAddress;       // snapshot text

    @Column(nullable = false, length = 6)
    private String deliveryPincode;

    @Column(name = "delivery_instructions", length = 255)
    private String deliveryInstructions;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal subtotal;          // estimated items total

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal deliveryFee;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal estimatedTotal;    // subtotal + fee

    @Column(precision = 12, scale = 2)
    private BigDecimal finalTotal;        // filled at packing (step 18)

    @Column(name = "loyalty_points_redeemed", nullable = false)
    private int loyaltyPointsRedeemed = 0;

    @Column(name = "loyalty_discount_amount", nullable = false, precision = 10, scale = 2)
    private BigDecimal loyaltyDiscountAmount = BigDecimal.ZERO;

    @Column(name = "promo_code", length = 32)
    private String promoCode;

    @Column(name = "promo_discount_amount", nullable = false, precision = 10, scale = 2)
    private BigDecimal promoDiscountAmount = BigDecimal.ZERO;

    @Column(length = 255)
    private String cancelReason;

    /** Empty on orders from before the customer could choose. */
    @Enumerated(EnumType.STRING)
    @Column(length = 10)
    private IfUnavailable ifUnavailable;

    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    @Column(nullable = false)
    private LocalDateTime updatedAt = LocalDateTime.now();

    @PreUpdate
    void touch() { this.updatedAt = LocalDateTime.now(); }

    @OneToMany(mappedBy = "order", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<OrderItem> items = new ArrayList<>();
}