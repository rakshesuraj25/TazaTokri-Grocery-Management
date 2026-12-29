package com.tazatokri.order;

public enum OrderStatus {
    PENDING_PAYMENT, PLACED, CONFIRMED, PACKED, OUT_FOR_DELIVERY, DELIVERED, CANCELLED;

    /** Orders the shop or a rider still has to do something for. */
    public static final java.util.List<OrderStatus> OPEN = java.util.List.of(PLACED, CONFIRMED, PACKED, OUT_FOR_DELIVERY);
}