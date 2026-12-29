package com.tazatokri.delivery;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

import com.tazatokri.delivery.DeliveryDtos.GroupBucket;
import com.tazatokri.delivery.DeliveryDtos.StaffDeliveryBoardResponse;
import com.tazatokri.delivery.DeliveryDtos.StaffDeliveryOrderItem;
import com.tazatokri.order.CustomerOrder;
import com.tazatokri.order.CustomerOrderRepository;
import com.tazatokri.order.OrderPaymentMethod;
import com.tazatokri.order.OrderStatus;
import com.tazatokri.payment.PaymentRepository;
import com.tazatokri.user.User;
import com.tazatokri.user.UserRepository;

/** The delivery lists: the shop's board for a day and a rider's own orders. Only reads. */
class DeliveryBoard {

	private static final ZoneId IST = ZoneId.of("Asia/Kolkata");

	private final DeliveryAttemptRepository attempts;
	private final CustomerOrderRepository orders;
	private final UserRepository users;
	private final PaymentRepository paymentRepo;
	private final DeliveryEvidenceRepository evidenceRepo;

	DeliveryBoard(DeliveryAttemptRepository attempts, CustomerOrderRepository orders, UserRepository users,
			PaymentRepository paymentRepo, DeliveryEvidenceRepository evidenceRepo) {
		this.attempts = attempts;
		this.orders = orders;
		this.users = users;
		this.paymentRepo = paymentRepo;
		this.evidenceRepo = evidenceRepo;
	}

	StaffDeliveryBoardResponse staffBoard(
			LocalDate date,
			String stageFilter,
			String pincodeFilter,
			Long deliveryUserIdFilter) {

		LocalDate targetDate = (date == null) ? LocalDate.now(IST) : date;
		return boardOf(orders.findByDeliveryDateOrderByIdDesc(targetDate), targetDate, stageFilter, pincodeFilter,
				deliveryUserIdFilter);
	}

	StaffDeliveryBoardResponse openBoard() {
		return boardOf(orders.findByStatusInOrderByDeliveryDateAscIdAsc(OrderStatus.OPEN), LocalDate.now(IST),
				null, null, null);
	}

	private StaffDeliveryBoardResponse boardOf(List<CustomerOrder> dateOrders, LocalDate targetDate,
			String stageFilter, String pincodeFilter, Long deliveryUserIdFilter) {
		if (dateOrders.isEmpty()) {
			return new StaffDeliveryBoardResponse(
					targetDate, 0, 0, 0, 0, 0, 0,
					List.of(), List.of(), List.of(), List.of());
		}

		List<Long> orderIds = dateOrders.stream().map(CustomerOrder::getId).toList();

		Map<Long, DeliveryAttempt> latestAttemptByOrder = new HashMap<>();
		for (DeliveryAttempt a : attempts.findByOrderIdInOrderByIdAsc(orderIds)) {
			latestAttemptByOrder.put(a.getOrderId(), a);
		}

		List<Long> userIdsToLoad = new ArrayList<>();
		for (CustomerOrder o : dateOrders) {
			userIdsToLoad.add(o.getCustomerId());
		}
		for (DeliveryAttempt a : latestAttemptByOrder.values()) {
			userIdsToLoad.add(a.getDeliveryUserId());
		}
		Map<Long, User> usersById = users.findAllById(userIdsToLoad.stream().distinct().toList()).stream()
				.collect(Collectors.toMap(User::getId, Function.identity()));

		Map<Long, BigDecimal> paidByOrder = paidPerOrder(orderIds);

		Map<Long, Long> latestEvidenceIdByOrder = latestPhotos(orderIds);

		int readyCount = 0;
		int assignedCount = 0;
		int outCount = 0;
		int deliveredCount = 0;
		int failedCount = 0;
		int cancelledCount = 0;

		Map<String, Integer> pincodeCounts = new LinkedHashMap<>();
		Map<String, Integer> localityCounts = new LinkedHashMap<>();
		Map<String, Integer> assigneeCounts = new LinkedHashMap<>();
		Map<String, String> assigneeLabels = new LinkedHashMap<>();

		List<StaffDeliveryOrderItem> items = new ArrayList<>();

		for (CustomerOrder o : dateOrders) {
			DeliveryAttempt attempt = latestAttemptByOrder.get(o.getId());
			User customer = usersById.get(o.getCustomerId());
			User deliveryPerson = attempt != null ? usersById.get(attempt.getDeliveryUserId()) : null;

			String stage = resolveDeliveryStage(o, attempt);
			switch (stage) {
				case "READY_FOR_DELIVERY" -> readyCount++;
				case "ASSIGNED" -> assignedCount++;
				case "OUT_FOR_DELIVERY" -> outCount++;
				case "DELIVERED" -> deliveredCount++;
				case "FAILED", "RETURNED_TO_STORE" -> failedCount++;
				case "CANCELLED" -> cancelledCount++;
				default -> {
				}
			}

			BigDecimal orderAmt = o.getFinalTotal() != null ? o.getFinalTotal() : o.getEstimatedTotal();
			if (orderAmt == null) orderAmt = BigDecimal.ZERO;
			BigDecimal netPaid = paidByOrder.getOrDefault(o.getId(), BigDecimal.ZERO);
			BigDecimal due = o.getFinalTotal() == null
					? (o.getPaymentMethod() == OrderPaymentMethod.COD ? orderAmt : BigDecimal.ZERO)
					: o.getFinalTotal().subtract(netPaid).max(BigDecimal.ZERO);
			String paymentStatus = (o.getStatus() == OrderStatus.DELIVERED
					|| o.getPaymentMethod() == OrderPaymentMethod.ONLINE
					|| due.signum() == 0)
					? "PAID"
					: "COD_DUE";

			String locality = extractLocality(o.getDeliveryAddress(), o.getDeliveryPincode());

			if (!"CANCELLED".equals(stage)) {
				pincodeCounts.merge(o.getDeliveryPincode(), 1, Integer::sum);
				localityCounts.merge(locality, 1, Integer::sum);
				String assigneeKey = deliveryPerson != null ? String.valueOf(deliveryPerson.getId()) : "UNASSIGNED";
				String assigneeLabel = deliveryPerson != null ? deliveryPerson.getFullName() : "Unassigned";
				assigneeCounts.merge(assigneeKey, 1, Integer::sum);
				assigneeLabels.put(assigneeKey, assigneeLabel);
			}

			if (stageFilter != null && !stageFilter.isBlank() && !"ALL".equalsIgnoreCase(stageFilter)) {
				if (!stage.equalsIgnoreCase(stageFilter.trim())) {
					continue;
				}
			}
			if (pincodeFilter != null && !pincodeFilter.isBlank()) {
				if (!o.getDeliveryPincode().equals(pincodeFilter.trim())) {
					continue;
				}
			}
			if (deliveryUserIdFilter != null) {
				if (attempt == null || !attempt.getDeliveryUserId().equals(deliveryUserIdFilter)) {
					continue;
				}
			}

			Long evidenceId = latestEvidenceIdByOrder.get(o.getId());
			items.add(new StaffDeliveryOrderItem(
					o.getId(),
					o.getStatus(),
					stage,
					attempt != null ? attempt.getStatus() : null,
					attempt != null ? attempt.getId() : null,
					o.getDeliveryDate(),
					customer != null ? customer.getFullName() : "Customer #" + o.getCustomerId(),
					customer != null ? customer.getPhone() : "",
					o.getDeliveryAddress(),
					o.getDeliveryPincode(),
					locality,
					o.getDeliveryInstructions(),
					orderAmt,
					o.getPaymentMethod(),
					paymentStatus,
					due,
					deliveryPerson != null ? deliveryPerson.getId() : (attempt != null ? attempt.getDeliveryUserId() : null),
					deliveryPerson != null ? deliveryPerson.getFullName() : null,
					deliveryPerson != null ? deliveryPerson.getPhone() : null,
					attempt != null && attempt.isOtpVerified(),
					attempt != null ? attempt.getOtpVerificationMethod() : null,
					evidenceId != null,
					evidenceId,
					attempt != null ? attempt.getFailureReason() : o.getCancelReason(),
					o.getDeliveryFrom(),
					o.getDeliveryTo()));
		}

		List<GroupBucket> byPincode = pincodeCounts.entrySet().stream()
				.map(e -> new GroupBucket(e.getKey(), "PIN " + e.getKey(), e.getValue()))
				.toList();
		List<GroupBucket> byLocality = localityCounts.entrySet().stream()
				.map(e -> new GroupBucket(e.getKey(), e.getKey(), e.getValue()))
				.toList();
		List<GroupBucket> byAssignee = assigneeCounts.entrySet().stream()
				.map(e -> new GroupBucket(e.getKey(), assigneeLabels.getOrDefault(e.getKey(), e.getKey()), e.getValue()))
				.toList();

		return new StaffDeliveryBoardResponse(
				targetDate,
				readyCount,
				assignedCount,
				outCount,
				deliveredCount,
				failedCount,
				cancelledCount,
				byPincode,
				byLocality,
				byAssignee,
				items);
	}

	List<DeliveryOrderResponse> ordersOf(Long rider) {
		List<DeliveryAttempt> mine = attempts.findByDeliveryUserIdAndStatusInOrderByIdAsc(rider, DeliveryAccess.ACTIVE);
		if (mine.isEmpty()) {
			return List.of();
		}

		Map<Long, DeliveryAttempt> byOrder = mine.stream()
				.collect(Collectors.toMap(DeliveryAttempt::getOrderId, Function.identity(), (first, second) -> second));

		List<CustomerOrder> list = orders.findWithDetailsByIdIn(byOrder.keySet());

		Map<Long, User> customers = users
				.findAllById(list.stream().map(CustomerOrder::getCustomerId).distinct().toList()).stream()
				.collect(Collectors.toMap(User::getId, Function.identity()));

		Map<Long, BigDecimal> paid = paidPerOrder(byOrder.keySet());

		Map<Long, Long> latestEvidenceIdByOrder = latestPhotos(byOrder.keySet());

		return list.stream()
				.filter(o -> o.getStatus() == OrderStatus.PACKED || o.getStatus() == OrderStatus.OUT_FOR_DELIVERY)
				.map(o -> {
					BigDecimal due = o.getFinalTotal() == null ? BigDecimal.ZERO
							: o.getFinalTotal().subtract(paid.getOrDefault(o.getId(), BigDecimal.ZERO))
									.max(BigDecimal.ZERO);
					Long evId = latestEvidenceIdByOrder.get(o.getId());
					return DeliveryOrderResponse.from(
							o,
							byOrder.get(o.getId()),
							customers.get(o.getCustomerId()),
							due,
							evId != null,
							evId);
				}).toList();
	}

	private Map<Long, BigDecimal> paidPerOrder(Collection<Long> orderIds) {
		Map<Long, BigDecimal> paid = new HashMap<>();
		paymentRepo.netPaidByOrder(orderIds).forEach(x -> paid.put(x.getOrderId(), x.getAmount()));
		return paid;
	}

	private Map<Long, Long> latestPhotos(Collection<Long> orderIds) {
		Map<Long, Long> latest = new HashMap<>();
		if (evidenceRepo != null) {
			for (DeliveryEvidence ev : evidenceRepo.findByOrderIdInOrderByIdDesc(orderIds)) {
				latest.putIfAbsent(ev.getOrderId(), ev.getId());
			}
		}
		return latest;
	}

	private static String resolveDeliveryStage(CustomerOrder o, DeliveryAttempt attempt) {
		if (o.getStatus() == OrderStatus.CANCELLED) {
			return "CANCELLED";
		}
		if (o.getStatus() == OrderStatus.DELIVERED) {
			return "DELIVERED";
		}
		if (attempt != null) {
			if (attempt.getStatus() == DeliveryStatus.OUT_FOR_DELIVERY) {
				return "OUT_FOR_DELIVERY";
			}
			if (attempt.getStatus() == DeliveryStatus.ASSIGNED) {
				return "ASSIGNED";
			}
			if (attempt.getStatus() == DeliveryStatus.RETURNED_TO_STORE) {
				return "RETURNED_TO_STORE";
			}
			if (attempt.getStatus() == DeliveryStatus.FAILED) {
				return "FAILED";
			}
		}
		if (o.getStatus() == OrderStatus.PACKED) {
			return "READY_FOR_DELIVERY";
		}
		return "PREPARING";
	}

	private static String extractLocality(String deliveryAddress, String pincode) {
		if (deliveryAddress == null || deliveryAddress.isBlank()) {
			return "PIN " + pincode;
		}
		String[] parts = deliveryAddress.split(",");
		for (int i = parts.length - 1; i >= 0; i--) {
			String p = parts[i].trim();
			if (!p.isEmpty() && !p.equals(pincode) && !p.matches("^[0-9]{6}$")) {
				return p.length() > 35 ? p.substring(0, 35) : p;
			}
		}
		return "PIN " + pincode;
	}
}
