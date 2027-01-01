
package com.tazatokri.order;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import com.tazatokri.delivery.DeliveryAttemptRepository;
import com.tazatokri.delivery.DeliveryStatus;
import com.tazatokri.push.PushService;
import com.tazatokri.common.BadRequestException;
import com.tazatokri.common.InvalidOrderStateException;
import com.tazatokri.common.ResourceNotFoundException;
import com.tazatokri.inventory.InventoryService;
import com.tazatokri.inventory.MovementType;
import com.tazatokri.loyalty.LoyaltyService;
import com.tazatokri.payment.PaymentService;
import com.tazatokri.retention.PromoOfferService;
import com.tazatokri.user.PhoneCheckLookup;
import com.tazatokri.user.UserRepository;

@Service
public class OrderFlowService {

    /** Cancel reason of an unpaid online order that ran out of time; reports use it to tell expiries apart. */
    public static final String EXPIRED_REASON = "Payment not completed in time";


    private static final Set<OrderStatus> CANCEL_BEFORE_PACK =
            EnumSet.of(
                    OrderStatus.PENDING_PAYMENT,
                    OrderStatus.PLACED,
                    OrderStatus.CONFIRMED
            );

    private static final Set<OrderStatus> CANCEL_OWNER =
            EnumSet.of(
                    OrderStatus.PENDING_PAYMENT,
                    OrderStatus.PLACED,
                    OrderStatus.CONFIRMED,
                    OrderStatus.PACKED
            );

    private final CustomerOrderRepository orders;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private LoyaltyService loyaltyService;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private PromoOfferService promoOfferService;

    public void setLoyaltyService(LoyaltyService loyaltyService) {
        this.loyaltyService = loyaltyService;
    }

    public void setPromoOfferService(PromoOfferService promoOfferService) {
        this.promoOfferService = promoOfferService;
    }
    private final UserRepository users;
    private final InventoryService inventory;
    private final PaymentService paymentService;
    private final BigDecimal maxOverFactor;

    public OrderFlowService(
            CustomerOrderRepository orders,
            UserRepository users,
            InventoryService inventory,
            PaymentService paymentService,
            @Value("${app.order.max-over-percent}") BigDecimal maxOverPercent) {

        if (maxOverPercent.signum() < 0 ||
                maxOverPercent.compareTo(BigDecimal.valueOf(100)) > 0) {
            throw new IllegalStateException("Invalid app.order.max-over-percent");
        }

        this.orders = orders;
        this.users = users;
        this.inventory = inventory;
        this.paymentService = paymentService;

        this.maxOverFactor = BigDecimal.ONE.add(
                maxOverPercent.divide(
                        BigDecimal.valueOf(100),
                        4,
                        RoundingMode.HALF_UP
                )
        );
    }

    // ---------- staff reads ----------

    @Transactional(readOnly = true)
    public List<OrderResponse> listForStaff(LocalDate date, OrderStatus status) {
        return listForStaff(date, status, null);
    }

    @Transactional(readOnly = true)
    public List<OrderResponse> listForStaff(LocalDate date, OrderStatus status, String token) {
        LocalDate d = (date == null) ? LocalDate.now(com.tazatokri.delivery.DeliveryRules.IST) : date;
        String normalizedToken = DailyOrderTokenService.normalizeTokenSearch(token);

        List<CustomerOrder> list;
        if (normalizedToken != null) {
            list = orders.findByTokenDateAndDailyTokenOrderByIdDesc(d, normalizedToken).stream()
                    .filter(o -> status == null || o.getStatus() == status)
                    .toList();
        } else {
            list = (status == null)
                    ? orders.findByDeliveryDateOrderByIdDesc(d)
                    : orders.findByDeliveryDateAndStatusOrderByIdDesc(d, status);
        }

        return forStaff(list);
    }

    /** What still has to be packed or delivered: today, tomorrow and anything left over from before. */
    @Transactional(readOnly = true)
    public List<OrderResponse> listOpen() {
        return forStaff(orders.findByStatusInOrderByDeliveryDateAscIdAsc(OrderStatus.OPEN));
    }

    private PhoneCheckLookup phoneChecks;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    public void setPhoneChecks(PhoneCheckLookup phoneChecks) {
        this.phoneChecks = phoneChecks;
    }

    /** What staff see: the order, and whether the shop has checked the customer's number. */
    private List<OrderResponse> forStaff(List<CustomerOrder> list) {
        if (phoneChecks == null) {
            return list.stream().map(o -> OrderResponse.from(o, true)).toList();
        }
        Set<Long> checked = phoneChecks.checkedAmong(list.stream().map(CustomerOrder::getCustomerId).toList());
        return list.stream()
                .map(o -> OrderResponse.from(o, true).withPhoneChecked(checked.contains(o.getCustomerId())))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<OrderResponse> tokenHistory(LocalDate from, LocalDate to) {
        LocalDate todayIst = LocalDate.now(Clock.system(com.tazatokri.delivery.DeliveryRules.IST));
        LocalDate end = (to == null) ? todayIst : to;
        LocalDate start = (from == null) ? end.minusDays(6) : from;
        if (start.isAfter(end)) {
            throw new BadRequestException("'from' date must not be after 'to' date");
        }
        return forStaff(orders
                .findByTokenDateBetweenAndTokenNumberIsNotNullOrderByTokenDateDescTokenNumberDesc(start, end));
    }

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private OrderLifecycleAuditService auditService;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private OrderEventsService orderEventsService;

    public void setAuditService(OrderLifecycleAuditService auditService) {
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public OrderResponse getForStaff(Long id) {

        CustomerOrder order = orders.findWithDetailsById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found: " + id));
        return forStaff(List.of(order)).get(0);
    }

    @Transactional(readOnly = true)
    public List<OrderLifecycleAuditService.OrderHistoryResponse> historyForStaff(Long id) {
        orders.findById(id).orElseThrow(() -> new ResourceNotFoundException("Order not found: " + id));
        return auditService != null ? auditService.historyForOrder(id) : List.of();
    }

    @Transactional(readOnly = true)
    public List<OrderLifecycleAuditService.OrderHistoryResponse> historyForCustomer(Long id, String customerPhone) {
        Long customerId = users.findByPhone(customerPhone)
                .orElseThrow(() -> new BadRequestException("Unknown user"))
                .getId();
        CustomerOrder o = orders.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found: " + id));
        if (!o.getCustomerId().equals(customerId)) {
            throw new ResourceNotFoundException("Order not found: " + id);
        }
        return auditService != null ? auditService.historyForOrder(id) : List.of();
    }

    // ---------- confirm ----------

    @Transactional
    public OrderResponse confirm(Long id) {
        return confirm(id, null);
    }

    @Transactional
    public OrderResponse confirm(Long id, String actorPhone) {

        CustomerOrder o = lock(id);

        OrderStatus prev = o.getStatus();
        requireStatus(o, OrderStatus.PLACED);
        OrderLifecycleAuditService.validateOrderTransition(prev, OrderStatus.CONFIRMED);

        o.setStatus(OrderStatus.CONFIRMED);
        if (auditService != null) {
            Long actorId = actorPhone != null
                    ? users.findByPhone(actorPhone).map(u -> u.getId()).orElse(null)
                    : null;
            auditService.recordTransition(o, "ORDER", prev.name(), OrderStatus.CONFIRMED.name(),
                    actorId, actorPhone, "STAFF", "Order confirmed");
        }

        if (orderEventsService != null) {
            orderEventsService.publishAfterCommit(o, "ORDER_CONFIRMED");
        }
        return OrderResponse.from(o, true);
    }

    // ---------- pack ----------

    @Transactional
    public OrderResponse pack(Long id, PackRequest req, String actorPhone) {

        CustomerOrder o = lock(id);

        OrderStatus prev = o.getStatus();
        requireStatus(o, OrderStatus.CONFIRMED);
        OrderLifecycleAuditService.validateOrderTransition(prev, OrderStatus.PACKED);

        Map<Long, BigDecimal> actual = new HashMap<>();

        for (PackRequest.Line l : req.items()) {

            if (actual.put(
                    l.vegetableId(),
                    l.actualQuantity().setScale(3, RoundingMode.HALF_UP)
            ) != null) {
                throw new BadRequestException(
                        "Vegetable repeated: " + l.vegetableId()
                );
            }
        }

        if (actual.size() != o.getItems().size()) {
            throw new BadRequestException(
                    "Give the packed weight of every item in the order"
            );
        }

        if (actual.values().stream().noneMatch(q -> q.signum() > 0)) {
            throw new BadRequestException(
                    "Nothing to pack. Cancel the order instead"
            );
        }

        Set<Long> replaced = o.getItems().stream()
                .map(OrderItem::getReplacesVegetableId)
                .filter(java.util.Objects::nonNull)
                .collect(java.util.stream.Collectors.toSet());

        // Sort by vegetable ID so inventory locks are acquired consistently.
        List<OrderItem> items = o.getItems().stream()
                .sorted(Comparator.comparing(i -> i.getVegetable().getId()))
                .toList();

        BigDecimal itemsTotal = BigDecimal.ZERO;

        for (OrderItem item : items) {

            BigDecimal a = actual.get(item.getVegetable().getId());

            if (a == null) {
                throw new BadRequestException(
                        "Missing weight for " + item.getVegetable().getNameEn()
                );
            }

            if (a.signum() > 0 && replaced.contains(item.getVegetable().getId())) {
                throw new BadRequestException(item.getVegetable().getNameEn()
                        + " was replaced by another vegetable. Pack 0 or take the replacement out");
            }

            BigDecimal max = item.getQuantity()
                    .multiply(maxOverFactor)
                    .setScale(3, RoundingMode.DOWN);

            if (a.compareTo(max) > 0) {
                throw new BadRequestException(
                        item.getVegetable().getNameEn()
                                + ": packed weight is too far above the ordered "
                                + item.getQuantity().stripTrailingZeros().toPlainString()
                );
            }

            BigDecimal diff = a.subtract(item.getQuantity());

            if (diff.signum() > 0) {

                inventory.record(
                        item.getVegetable().getId(),
                        MovementType.ONLINE_SALE,
                        diff,
                        "Order #" + o.getId() + " packed above ordered weight",
                        "ORDER",
                        o.getId(),
                        actorPhone
                );

            } else if (diff.signum() < 0) {

                inventory.record(
                        item.getVegetable().getId(),
                        MovementType.ONLINE_CANCEL_RETURN,
                        diff.negate(),
                        "Order #" + o.getId() + " packed below ordered weight",
                        "ORDER",
                        o.getId(),
                        actorPhone
                );
            }

            item.setActualQuantity(a);

            BigDecimal line = a.multiply(item.getUnitPrice()).setScale(2, RoundingMode.HALF_UP);
            // A replacement never costs more than the item it stands for, also when it weighs a little more.
            item.setFinalLineTotal(item.getReplacesVegetableId() == null
                    ? line
                    : line.min(item.getEstimatedLineTotal()));

            itemsTotal = itemsTotal.add(item.getFinalLineTotal());
        }

        BigDecimal loyaltyDiscount = o.getLoyaltyDiscountAmount() != null
                ? o.getLoyaltyDiscountAmount()
                : BigDecimal.ZERO;
        BigDecimal promoDiscount = o.getPromoDiscountAmount() != null
                ? o.getPromoDiscountAmount()
                : BigDecimal.ZERO;
        BigDecimal netItemsTotal = itemsTotal.subtract(loyaltyDiscount).subtract(promoDiscount).max(BigDecimal.ZERO);
        o.setFinalTotal(netItemsTotal.add(o.getDeliveryFee()));

        o.setStatus(OrderStatus.PACKED);
        if (auditService != null) {
            Long actorId = actorPhone != null
                    ? users.findByPhone(actorPhone).map(u -> u.getId()).orElse(null)
                    : null;
            auditService.recordTransition(o, "ORDER", OrderStatus.CONFIRMED.name(), OrderStatus.PACKED.name(),
                    actorId, actorPhone, "STAFF", "Order weighed and packed");
        }

        // Queue refund after calculating the final packed amount.
        paymentService.queueRefund(o.getId(), o.getFinalTotal());

        if (orderEventsService != null) {
            orderEventsService.publishAfterCommit(o, "ORDER_PACKED");
        }
        return OrderResponse.from(o, true);
    }

    // ---------- cancel ----------

    @Transactional
    public OrderResponse cancelByCustomer(
            Long id,
            String reason,
            String customerPhone) {

        Long customerId = users.findByPhone(customerPhone)
                .orElseThrow(() -> new BadRequestException("Unknown user"))
                .getId();

        CustomerOrder o = lock(id);

        if (!o.getCustomerId().equals(customerId)) {
            throw new ResourceNotFoundException("Order not found: " + id);
        }

        return cancel(o, reason, customerPhone, CANCEL_BEFORE_PACK);
    }

    @Transactional
    public OrderResponse cancelByStaff(
            Long id,
            String reason,
            String actorPhone,
            boolean owner) {

        if (reason == null || reason.isBlank()) {
            throw new BadRequestException("A reason is required");
        }

        CustomerOrder o = lock(id);

        return cancel(
                o,
                reason,
                actorPhone,
                owner ? CANCEL_OWNER : CANCEL_BEFORE_PACK
        );
    }

    private OrderResponse cancel(
            CustomerOrder o,
            String reason,
            String actorPhone,
            Set<OrderStatus> allowed) {

        if (!allowed.contains(o.getStatus())) {
            throw new InvalidOrderStateException(
                    "Order cannot be cancelled when it is " + o.getStatus()
            );
        }
        OrderStatus prevStatus = o.getStatus();
        OrderLifecycleAuditService.validateOrderTransition(prevStatus, OrderStatus.CANCELLED);

        List<OrderItem> items = o.getItems().stream()
                .sorted(Comparator.comparing(i -> i.getVegetable().getId()))
                .toList();

        for (OrderItem item : items) {

            BigDecimal deducted = (item.getActualQuantity() != null)
                    ? item.getActualQuantity()
                    : item.getQuantity();

            if (deducted.signum() > 0) {

                inventory.record(
                        item.getVegetable().getId(),
                        MovementType.ONLINE_CANCEL_RETURN,
                        deducted,
                        "Order #" + o.getId() + " cancelled",
                        "ORDER",
                        o.getId(),
                        actorPhone
                );
            }
        }

        o.setStatus(OrderStatus.CANCELLED);

        o.setCancelReason(
                (reason == null || reason.isBlank()) ? null : reason.trim()
        );

        OrderPaymentStatus prevPayStatus = o.getPaymentStatus();
        if (prevPayStatus == OrderPaymentStatus.PENDING || prevPayStatus == OrderPaymentStatus.FAILED) {
            o.setPaymentStatus(OrderPaymentStatus.CANCELLED);
        }

        if (auditService != null) {
            Long actorId = actorPhone != null
                    ? users.findByPhone(actorPhone).map(u -> u.getId()).orElse(null)
                    : null;
            String actorRole = allowed == CANCEL_OWNER ? "OWNER"
                    : (o.getCustomerId() != null && actorId != null && actorId.equals(o.getCustomerId()) ? "CUSTOMER" : "STAFF");
            auditService.recordTransition(o, "ORDER", prevStatus.name(), OrderStatus.CANCELLED.name(),
                    actorId, actorPhone, actorRole, o.getCancelReason());
            if (o.getPaymentStatus() != prevPayStatus) {
                auditService.recordTransition(o, "PAYMENT",
                        prevPayStatus != null ? prevPayStatus.name() : null,
                        o.getPaymentStatus().name(),
                        actorId, actorPhone, actorRole, o.getCancelReason());
            }
        }

        takeFromRider(o);
        // Queue the refund for the cancelled order.
        paymentService.queueRefund(o.getId(), BigDecimal.ZERO);

        if (loyaltyService != null) {
            loyaltyService.reverseForCancelledOrder(o);
        }

        if (promoOfferService != null && o.getPromoCode() != null && !o.getPromoCode().isBlank()) {
            promoOfferService.releaseRedemptionForCancelledOrder(o.getId());
        }

        if (orderEventsService != null) {
            orderEventsService.publishAfterCommit(o, "ORDER_CANCELLED");
        }
        return OrderResponse.from(o, true);
    }

    // ---------- helpers ----------

    private DeliveryAttemptRepository deliveries;
    private PushService push;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    public void setDeliveries(DeliveryAttemptRepository deliveries) {
        this.deliveries = deliveries;
    }

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    public void setPush(PushService push) {
        this.push = push;
    }

    /** A packed order may already be with a rider. It leaves their list, and their phone says so. */
    private void takeFromRider(CustomerOrder o) {
        if (deliveries == null) {
            return;
        }
        deliveries.findFirstByOrderIdAndStatusIn(o.getId(),
                EnumSet.of(DeliveryStatus.ASSIGNED, DeliveryStatus.OUT_FOR_DELIVERY)).ifPresent(a -> {
            a.setStatus(DeliveryStatus.UNASSIGNED);
            a.setFinishedAt(LocalDateTime.now());
            a.setDeliveryNote("Order cancelled");
            o.setDeliveryStatus(OrderDeliveryStatus.PENDING);
            if (push != null) {
                push.riderDelivery(a.getDeliveryUserId(), o.getId(), false);
            }
        });
    }


    private CustomerOrder lock(Long id) {

        return orders.findByIdForUpdate(id)
                .orElseThrow(() ->
                        new ResourceNotFoundException("Order not found: " + id));
    }

    private void requireStatus(CustomerOrder o, OrderStatus expected) {

        if (o.getStatus() != expected) {
            throw new InvalidOrderStateException(
                    "Order is " + o.getStatus() + ", expected " + expected
            );
        }
    }
    
    /** Called by the expiry job inside its own locked transaction. */
    @Transactional(propagation = Propagation.MANDATORY)
    public void expireLocked(CustomerOrder o, String customerPhone) {
        requireStatus(o, OrderStatus.PENDING_PAYMENT);
        cancel(o, EXPIRED_REASON, customerPhone, CANCEL_BEFORE_PACK);
    }
}
