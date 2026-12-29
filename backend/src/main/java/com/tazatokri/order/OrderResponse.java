package com.tazatokri.order;

import com.tazatokri.catalog.UnitType;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public record OrderResponse(Long id, OrderStatus status, OrderPaymentMethod paymentMethod,
        LocalDate deliveryDate, String deliveryAddress, String deliveryPincode,
        String deliveryInstructions,
        BigDecimal subtotal, BigDecimal deliveryFee, BigDecimal estimatedTotal,
        BigDecimal finalTotal, LocalDateTime createdAt, List<Item> items,
        int loyaltyPointsRedeemed, BigDecimal loyaltyDiscountAmount,
        String promoCode, BigDecimal promoDiscountAmount,
        LocalDate tokenDate, Integer tokenNumber, String dailyToken,
        OrderPaymentStatus paymentStatus, OrderDeliveryStatus deliveryStatus,
        /** For staff: has the shop checked the customer's phone number? Null for customers. */
        Boolean phoneChecked,
        /** What to do when a vegetable is not there. Null on older orders. */
        IfUnavailable ifUnavailable,
        /** The promised hours, such as 17:00 and 20:00. Null when only the day was promised. */
        String deliveryFrom, String deliveryTo) {

    public OrderResponse(Long id, OrderStatus status, OrderPaymentMethod paymentMethod,
            LocalDate deliveryDate, String deliveryAddress, String deliveryPincode,
            String deliveryInstructions,
            BigDecimal subtotal, BigDecimal deliveryFee, BigDecimal estimatedTotal,
            BigDecimal finalTotal, LocalDateTime createdAt, List<Item> items,
            int loyaltyPointsRedeemed, BigDecimal loyaltyDiscountAmount,
            String promoCode, BigDecimal promoDiscountAmount,
            LocalDate tokenDate, Integer tokenNumber, String dailyToken,
            OrderPaymentStatus paymentStatus, OrderDeliveryStatus deliveryStatus) {
        this(id, status, paymentMethod, deliveryDate, deliveryAddress, deliveryPincode,
                deliveryInstructions, subtotal, deliveryFee, estimatedTotal, finalTotal,
                createdAt, items, loyaltyPointsRedeemed, loyaltyDiscountAmount, promoCode, promoDiscountAmount,
                tokenDate, tokenNumber, dailyToken, paymentStatus, deliveryStatus, null, null, null, null);
    }

    public OrderResponse withPhoneChecked(boolean checked) {
        return new OrderResponse(id, status, paymentMethod, deliveryDate, deliveryAddress, deliveryPincode,
                deliveryInstructions, subtotal, deliveryFee, estimatedTotal, finalTotal,
                createdAt, items, loyaltyPointsRedeemed, loyaltyDiscountAmount, promoCode, promoDiscountAmount,
                tokenDate, tokenNumber, dailyToken, paymentStatus, deliveryStatus, checked, ifUnavailable,
                deliveryFrom, deliveryTo);
    }

    public OrderResponse(Long id, OrderStatus status, OrderPaymentMethod paymentMethod,
            LocalDate deliveryDate, String deliveryAddress, String deliveryPincode,
            BigDecimal subtotal, BigDecimal deliveryFee, BigDecimal estimatedTotal,
            BigDecimal finalTotal, LocalDateTime createdAt, List<Item> items) {
        this(id, status, paymentMethod, deliveryDate, deliveryAddress, deliveryPincode, null,
                subtotal, deliveryFee, estimatedTotal, finalTotal, createdAt, items,
                0, BigDecimal.ZERO, null, BigDecimal.ZERO, null, null, null, null, null);
    }

    public OrderResponse(Long id, OrderStatus status, OrderPaymentMethod paymentMethod,
            LocalDate deliveryDate, String deliveryAddress, String deliveryPincode,
            String deliveryInstructions,
            BigDecimal subtotal, BigDecimal deliveryFee, BigDecimal estimatedTotal,
            BigDecimal finalTotal, LocalDateTime createdAt, List<Item> items) {
        this(id, status, paymentMethod, deliveryDate, deliveryAddress, deliveryPincode,
                deliveryInstructions, subtotal, deliveryFee, estimatedTotal, finalTotal,
                createdAt, items, 0, BigDecimal.ZERO, null, BigDecimal.ZERO, null, null, null, null, null);
    }

    public OrderResponse(Long id, OrderStatus status, OrderPaymentMethod paymentMethod,
            LocalDate deliveryDate, String deliveryAddress, String deliveryPincode,
            String deliveryInstructions,
            BigDecimal subtotal, BigDecimal deliveryFee, BigDecimal estimatedTotal,
            BigDecimal finalTotal, LocalDateTime createdAt, List<Item> items,
            int loyaltyPointsRedeemed, BigDecimal loyaltyDiscountAmount) {
        this(id, status, paymentMethod, deliveryDate, deliveryAddress, deliveryPincode,
                deliveryInstructions, subtotal, deliveryFee, estimatedTotal, finalTotal,
                createdAt, items, loyaltyPointsRedeemed, loyaltyDiscountAmount, null, BigDecimal.ZERO,
                null, null, null, null, null);
    }

    public OrderResponse(Long id, OrderStatus status, OrderPaymentMethod paymentMethod,
            LocalDate deliveryDate, String deliveryAddress, String deliveryPincode,
            String deliveryInstructions,
            BigDecimal subtotal, BigDecimal deliveryFee, BigDecimal estimatedTotal,
            BigDecimal finalTotal, LocalDateTime createdAt, List<Item> items,
            int loyaltyPointsRedeemed, BigDecimal loyaltyDiscountAmount,
            String promoCode, BigDecimal promoDiscountAmount) {
        this(id, status, paymentMethod, deliveryDate, deliveryAddress, deliveryPincode,
                deliveryInstructions, subtotal, deliveryFee, estimatedTotal, finalTotal,
                createdAt, items, loyaltyPointsRedeemed, loyaltyDiscountAmount, promoCode, promoDiscountAmount,
                null, null, null, null, null);
    }

    public OrderResponse(Long id, OrderStatus status, OrderPaymentMethod paymentMethod,
            LocalDate deliveryDate, String deliveryAddress, String deliveryPincode,
            String deliveryInstructions,
            BigDecimal subtotal, BigDecimal deliveryFee, BigDecimal estimatedTotal,
            BigDecimal finalTotal, LocalDateTime createdAt, List<Item> items,
            int loyaltyPointsRedeemed, BigDecimal loyaltyDiscountAmount,
            String promoCode, BigDecimal promoDiscountAmount,
            LocalDate tokenDate, Integer tokenNumber, String dailyToken) {
        this(id, status, paymentMethod, deliveryDate, deliveryAddress, deliveryPincode,
                deliveryInstructions, subtotal, deliveryFee, estimatedTotal, finalTotal,
                createdAt, items, loyaltyPointsRedeemed, loyaltyDiscountAmount, promoCode, promoDiscountAmount,
                tokenDate, tokenNumber, dailyToken, null, null);
    }

    /** baseUnit is the unit that quantity and actualQuantity are measured in (KG, PIECE or BUNCH). */
    public record Item(Long vegetableId, String vegetableName, BigDecimal quantity,
            BigDecimal unitPrice, BigDecimal estimatedLineTotal,
            BigDecimal actualQuantity, BigDecimal finalLineTotal, UnitType baseUnit,
            /** The vegetable this one is packed in place of, if any. */
            Long replacesVegetableId) {

        public Item(Long vegetableId, String vegetableName, BigDecimal quantity,
                BigDecimal unitPrice, BigDecimal estimatedLineTotal,
                BigDecimal actualQuantity, BigDecimal finalLineTotal, UnitType baseUnit) {
            this(vegetableId, vegetableName, quantity, unitPrice, estimatedLineTotal, actualQuantity,
                    finalLineTotal, baseUnit, null);
        }
    }

    public static OrderResponse from(CustomerOrder o, boolean withItems) {
        List<Item> items = withItems
                ? o.getItems().stream().map(i -> new Item(i.getVegetable().getId(),
                        i.getVegetable().getNameEn(), i.getQuantity(), i.getUnitPrice(),
                        i.getEstimatedLineTotal(), i.getActualQuantity(),
                        i.getFinalLineTotal(), i.getVegetable().getBaseUnit(),
                        i.getReplacesVegetableId())).toList()
                : List.of();
        return new OrderResponse(o.getId(), o.getStatus(), o.getPaymentMethod(),
                o.getDeliveryDate(), o.getDeliveryAddress(), o.getDeliveryPincode(),
                o.getDeliveryInstructions(),
                o.getSubtotal(), o.getDeliveryFee(), o.getEstimatedTotal(),
                o.getFinalTotal(), o.getCreatedAt(), items,
                o.getLoyaltyPointsRedeemed(),
                o.getLoyaltyDiscountAmount() != null ? o.getLoyaltyDiscountAmount() : BigDecimal.ZERO,
                o.getPromoCode(),
                o.getPromoDiscountAmount() != null ? o.getPromoDiscountAmount() : BigDecimal.ZERO,
                o.getTokenDate(),
                o.getTokenNumber(),
                o.getDailyToken(),
                o.getPaymentStatus() != null ? o.getPaymentStatus() : OrderPaymentStatus.PENDING,
                o.getDeliveryStatus() != null ? o.getDeliveryStatus() : OrderDeliveryStatus.PENDING,
                null, o.getIfUnavailable(), o.getDeliveryFrom(), o.getDeliveryTo());
    }
}
