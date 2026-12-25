package com.tazatokri.delivery;

import java.util.List;

import com.tazatokri.common.BadRequestException;
import com.tazatokri.common.ResourceNotFoundException;
import com.tazatokri.order.CustomerOrder;
import com.tazatokri.order.CustomerOrderRepository;
import com.tazatokri.user.Role;
import com.tazatokri.user.User;
import com.tazatokri.user.UserRepository;

/** Shared by the delivery classes: finding the user and order, who may touch a delivery, and the delivery log. */
class DeliveryAccess {

	static final List<DeliveryStatus> ACTIVE = List.of(
			DeliveryStatus.ASSIGNED,
			DeliveryStatus.OUT_FOR_DELIVERY);

	private final DeliveryAttemptRepository attempts;
	private final CustomerOrderRepository orders;
	private final UserRepository users;
	private final DeliveryAuditLogRepository auditRepo;

	DeliveryAccess(DeliveryAttemptRepository attempts, CustomerOrderRepository orders, UserRepository users,
			DeliveryAuditLogRepository auditRepo) {
		this.attempts = attempts;
		this.orders = orders;
		this.users = users;
		this.auditRepo = auditRepo;
	}

	User findUser(String phone) {
		return users.findByPhone(phone)
				.orElseThrow(() -> new BadRequestException("Unknown user"));
	}

	/** Locks the order row until the transaction ends, so two people cannot change it together. */
	CustomerOrder lock(Long id) {
		return orders.findByIdForUpdate(id)
				.orElseThrow(() -> new ResourceNotFoundException("Order not found: " + id));
	}

	DeliveryAttempt myActive(Long orderId, Long myId) {
		return attempts.findFirstByOrderIdAndStatusIn(orderId, ACTIVE)
				.filter(a -> a.getDeliveryUserId().equals(myId))
				.orElseThrow(() -> new ResourceNotFoundException("Order not found: " + orderId));
	}

	/** Owner and staff get the newest attempt; a rider only their own active one. */
	DeliveryAttempt attemptFor(Long orderId, User actor) {
		boolean isAdmin = actor.getRoles().contains(Role.OWNER) || actor.getRoles().contains(Role.STAFF);
		if (isAdmin) {
			return attempts.findFirstByOrderIdAndStatusIn(orderId, ACTIVE)
					.or(() -> attempts.findFirstByOrderIdOrderByIdDesc(orderId))
					.orElseThrow(() -> new ResourceNotFoundException("No delivery attempt found for order: " + orderId));
		}
		return myActive(orderId, actor.getId());
	}

	void recordAudit(
			Long orderId,
			Long attemptId,
			String actionType,
			String fromStatus,
			String toStatus,
			User actor,
			String note) {
		if (auditRepo == null) return;
		DeliveryAuditLog log = new DeliveryAuditLog();
		log.setOrderId(orderId);
		log.setDeliveryAttemptId(attemptId);
		log.setActionType(actionType);
		log.setFromStatus(fromStatus);
		log.setToStatus(toStatus);
		log.setActorUserId(actor.getId());
		String primaryRole = actor.getRoles().stream().findFirst().map(Enum::name).orElse("USER");
		log.setActorRole(primaryRole);
		log.setNote(note != null && note.length() > 255 ? note.substring(0, 255) : note);
		auditRepo.save(log);
	}
}
