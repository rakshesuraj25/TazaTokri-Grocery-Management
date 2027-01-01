package com.tazatokri.delivery;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.function.BiConsumer;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.tazatokri.common.BadRequestException;
import com.tazatokri.common.InvalidOrderStateException;
import com.tazatokri.common.ResourceNotFoundException;
import com.tazatokri.delivery.DeliveryDtos.DeliveryAuditLogResponse;
import com.tazatokri.delivery.DeliveryDtos.DeliveryEvidenceResponse;
import com.tazatokri.delivery.DeliveryDtos.OtpIssueResponse;
import com.tazatokri.delivery.DeliveryDtos.OtpVerifyResponse;
import com.tazatokri.delivery.DeliveryDtos.StaffDeliveryBoardResponse;
import com.tazatokri.loyalty.LoyaltyService;
import com.tazatokri.notification.WhatsAppCloudApiProvider;
import com.tazatokri.order.CustomerOrder;
import com.tazatokri.order.CustomerOrderRepository;
import com.tazatokri.order.OrderDeliveryStatus;
import com.tazatokri.order.OrderEventsService;
import com.tazatokri.order.OrderLifecycleAuditService;
import com.tazatokri.order.OrderStatus;
import com.tazatokri.payment.CollectionRequest;
import com.tazatokri.payment.PaymentRepository;
import com.tazatokri.payment.PaymentService;
import com.tazatokri.push.PushService;
import com.tazatokri.user.Role;
import com.tazatokri.user.User;
import com.tazatokri.user.UserRepository;

/**
 * The way into deliveries, and the steps of one delivery: assign, start, deliver, fail, return.
 * The rest lives next door: {@link DeliveryBoard} (lists), {@link DeliveryCodes} (customer's code),
 * {@link DeliveryPhotos} (photos at the door) and {@link DeliveryAccess} (who may do what).
 * Every transaction starts here.
 */
@Service
public class DeliveryService {

	private final DeliveryAttemptRepository attempts;
	private final UserRepository users;
	private final PaymentService paymentService;
	private final DeliveryAuditLogRepository auditRepo;
	private final DeliveryAccess access;
	private final DeliveryBoard board;
	private final DeliveryCodes codes;
	private final DeliveryPhotos photos;
	private final boolean requirePodPhoto;

	@Autowired(required = false)
	private LoyaltyService loyaltyService;

	@Autowired(required = false)
	private OrderLifecycleAuditService orderAuditService;

	public void setOrderAuditService(OrderLifecycleAuditService orderAuditService) {
		this.orderAuditService = orderAuditService;
	}

	public void setLoyaltyService(LoyaltyService loyaltyService) {
		this.loyaltyService = loyaltyService;
	}

	/** Open screens: the shop's, the rider's and the customer's. Optional, so tests without it keep working. */
	private OrderEventsService screens;

	@Autowired(required = false)
	public void setScreens(OrderEventsService screens) {
		this.screens = screens;
	}

	/** Alerts on the rider's phone, also when the app is closed. */
	private PushService push;

	@Autowired(required = false)
	public void setPush(PushService push) {
		this.push = push;
	}

	public DeliveryService(
			DeliveryAttemptRepository attempts,
			CustomerOrderRepository orders,
			UserRepository users,
			PaymentService paymentService,
			PaymentRepository paymentRepo) {
		this(attempts, orders, users, paymentService, paymentRepo,
				null, null, null, null, null, null, 30, 5, false);
	}

	@Autowired
	public DeliveryService(
			DeliveryAttemptRepository attempts,
			CustomerOrderRepository orders,
			UserRepository users,
			PaymentService paymentService,
			PaymentRepository paymentRepo,
			DeliveryOtpRepository otpRepo,
			DeliveryEvidenceRepository evidenceRepo,
			DeliveryAuditLogRepository auditRepo,
			ProofStorageProvider storageProvider,
			PasswordEncoder passwordEncoder,
			WhatsAppCloudApiProvider whatsappProvider,
			@Value("${app.delivery.otp.ttl-minutes:30}") int otpTtlMinutes,
			@Value("${app.delivery.otp.max-attempts:5}") int otpMaxAttempts,
			@Value("${app.delivery.pod.require-photo:false}") boolean requirePodPhoto) {
		this.attempts = attempts;
		this.users = users;
		this.paymentService = paymentService;
		this.auditRepo = auditRepo;
		this.requirePodPhoto = requirePodPhoto;
		this.access = new DeliveryAccess(attempts, orders, users, auditRepo);
		this.board = new DeliveryBoard(attempts, orders, users, paymentRepo, evidenceRepo);
		this.codes = new DeliveryCodes(access, attempts, users, otpRepo, passwordEncoder, whatsappProvider,
				otpTtlMinutes, otpMaxAttempts);
		this.photos = new DeliveryPhotos(access, attempts, orders, evidenceRepo, storageProvider);
	}

	/** The customer's codes come from the same secret as the logins, mixed with their own words. */
	@Autowired(required = false)
	public void setCodeKey(@Value("${app.jwt.secret:}") String secret) {
		if (secret != null && !secret.isBlank()) codes.setKey(secret.getBytes(StandardCharsets.UTF_8));
	}

	/** Tests only: reads a new code, which is never in a log or an answer. */
	public void setTestOtpCaptureListener(BiConsumer<Long, String> listener) {
		codes.setTestListener(listener);
	}

	// ---------- staff side ----------

	@Transactional(readOnly = true)
	public List<DeliveryPersonResponse> people() {
		return users.findActiveByRole(Role.DELIVERY).stream()
				.map(u -> new DeliveryPersonResponse(u.getId(), u.getFullName(), u.getPhone()))
				.toList();
	}

	@Transactional(readOnly = true)
	public StaffDeliveryBoardResponse staffBoard(
			LocalDate date,
			String stageFilter,
			String pincodeFilter,
			Long deliveryUserIdFilter) {
		return board.staffBoard(date, stageFilter, pincodeFilter, deliveryUserIdFilter);
	}

	/** Every order that is not delivered yet, whatever its day. */
	@Transactional(readOnly = true)
	public StaffDeliveryBoardResponse openBoard() {
		return board.openBoard();
	}

	@Transactional
	public AttemptResponse assign(Long orderId, Long deliveryUserId, String actorPhone) {
		User actor = access.findUser(actorPhone);
		CustomerOrder o = access.lock(orderId);
		if (o.getStatus() != OrderStatus.PACKED && o.getStatus() != OrderStatus.OUT_FOR_DELIVERY) {
			throw new InvalidOrderStateException(
					"Order is " + o.getStatus() + ", expected PACKED or OUT_FOR_DELIVERY for assignment");
		}

		User targetDeliveryUser = users.findById(deliveryUserId)
				.filter(User::isActive)
				.filter(u -> u.getRoles().contains(Role.DELIVERY))
				.orElseThrow(() -> new BadRequestException("Not an active delivery person"));

		LocalDateTime now = LocalDateTime.now();
		boolean wasReassigned = false;

		Long riderBefore = null;
		var previousActive = attempts.findFirstByOrderIdAndStatusIn(orderId, DeliveryAccess.ACTIVE);
		if (previousActive.isPresent()) {
			DeliveryAttempt old = previousActive.get();
			old.setStatus(DeliveryStatus.UNASSIGNED);
			old.setFinishedAt(now);
			riderBefore = old.getDeliveryUserId();
			wasReassigned = true;
		}
		if (o.getStatus() == OrderStatus.OUT_FOR_DELIVERY) {
			o.setStatus(OrderStatus.PACKED);
		}
		codes.invalidateActiveOtps(orderId);

		DeliveryAttempt a = new DeliveryAttempt();
		a.setOrderId(orderId);
		a.setDeliveryUserId(targetDeliveryUser.getId());
		a.setAssignedBy(actor.getId());
		DeliveryAttempt saved = attempts.save(a);

		OrderDeliveryStatus prevDel = o.getDeliveryStatus();
		o.setDeliveryStatus(OrderDeliveryStatus.ASSIGNED);
		if (orderAuditService != null) {
			orderAuditService.recordTransition(o, "DELIVERY", prevDel != null ? prevDel.name() : null,
					OrderDeliveryStatus.ASSIGNED.name(), actor.getId(), actor.getPhone(), "STAFF",
					(wasReassigned ? "Reassigned to " : "Assigned to ") + targetDeliveryUser.getFullName());
		}

		access.recordAudit(
				orderId,
				saved.getId(),
				wasReassigned ? "REASSIGNED" : "ASSIGNED",
				wasReassigned ? "ASSIGNED" : "READY_FOR_DELIVERY",
				DeliveryStatus.ASSIGNED.name(),
				actor,
				(wasReassigned ? "Reassigned to " : "Assigned to ") + targetDeliveryUser.getFullName());

		tellScreens(o);
		if (!targetDeliveryUser.getId().equals(riderBefore)) {
			tellRider(riderBefore, orderId, false);
			tellRider(targetDeliveryUser.getId(), orderId, true);
		}
		return AttemptResponse.from(saved);
	}

	@Transactional
	public AttemptResponse unassign(Long orderId, String note, String actorPhone) {
		User actor = access.findUser(actorPhone);
		CustomerOrder o = access.lock(orderId);
		DeliveryAttempt active = attempts.findFirstByOrderIdAndStatusIn(orderId, DeliveryAccess.ACTIVE)
				.orElseThrow(() -> new InvalidOrderStateException(
						"No active delivery assignment found for order #" + orderId));

		LocalDateTime now = LocalDateTime.now();
		String prevStatus = active.getStatus().name();
		active.setStatus(DeliveryStatus.UNASSIGNED);
		active.setFinishedAt(now);
		if (note != null && !note.isBlank()) {
			active.setDeliveryNote(note.trim());
		}
		DeliveryAttempt saved = attempts.save(active);

		if (o.getStatus() == OrderStatus.OUT_FOR_DELIVERY) {
			o.setStatus(OrderStatus.PACKED);
		}
		OrderDeliveryStatus prevDel = o.getDeliveryStatus();
		o.setDeliveryStatus(OrderDeliveryStatus.PENDING);
		if (orderAuditService != null) {
			orderAuditService.recordTransition(o, "DELIVERY", prevDel != null ? prevDel.name() : null,
					OrderDeliveryStatus.PENDING.name(), actor.getId(), actor.getPhone(), "STAFF",
					(note != null && !note.isBlank()) ? note.trim() : "Delivery unassigned by staff");
		}
		codes.invalidateActiveOtps(orderId);

		access.recordAudit(
				orderId,
				saved.getId(),
				"UNASSIGNED",
				prevStatus,
				DeliveryStatus.UNASSIGNED.name(),
				actor,
				(note != null && !note.isBlank()) ? note.trim() : "Delivery unassigned by staff");

		tellScreens(o);
		tellRider(active.getDeliveryUserId(), orderId, false);
		return AttemptResponse.from(saved);
	}

	@Transactional
	public AttemptResponse returnToStore(Long orderId, String note, String actorPhone) {
		User actor = access.findUser(actorPhone);
		CustomerOrder o = access.lock(orderId);
		DeliveryAttempt latest = attempts.findFirstByOrderIdOrderByIdDesc(orderId)
				.orElseThrow(() -> new ResourceNotFoundException("No delivery attempt found for order: " + orderId));
		if (latest.getStatus() != DeliveryStatus.FAILED) {
			throw new InvalidOrderStateException(
					"Only a FAILED delivery attempt can be marked RETURNED_TO_STORE (current: " + latest.getStatus() + ")");
		}
		latest.setStatus(DeliveryStatus.RETURNED_TO_STORE);
		String cleanNote = (note == null || note.isBlank()) ? "Package returned to store" : note.trim();
		latest.setDeliveryNote(cleanNote);
		DeliveryAttempt saved = attempts.save(latest);

		OrderDeliveryStatus prevDel = o.getDeliveryStatus();
		o.setDeliveryStatus(OrderDeliveryStatus.RETURNED_TO_SHOP);
		if (orderAuditService != null) {
			orderAuditService.recordTransition(o, "DELIVERY", prevDel != null ? prevDel.name() : null,
					OrderDeliveryStatus.RETURNED_TO_SHOP.name(), actor.getId(), actor.getPhone(), "STAFF", cleanNote);
		}

		access.recordAudit(
				orderId,
				saved.getId(),
				"RETURNED_TO_STORE",
				DeliveryStatus.FAILED.name(),
				DeliveryStatus.RETURNED_TO_STORE.name(),
				actor,
				cleanNote);

		tellScreens(o);
		return AttemptResponse.from(saved);
	}

	@Transactional(readOnly = true)
	public List<AttemptResponse> history(Long orderId) {
		return attempts.findByOrderIdOrderByIdAsc(orderId).stream().map(AttemptResponse::from).toList();
	}

	@Transactional(readOnly = true)
	public List<DeliveryAuditLogResponse> auditTrail(Long orderId) {
		if (auditRepo == null) {
			return List.of();
		}
		return auditRepo.findByOrderIdOrderByCreatedAtAscIdAsc(orderId).stream()
				.map(DeliveryAuditLogResponse::from)
				.toList();
	}

	// ---------- delivery person side ----------

	@Transactional(readOnly = true)
	public List<DeliveryOrderResponse> myOrders(String phone) {
		return board.ordersOf(access.findUser(phone).getId());
	}

	@Transactional
	public AttemptResponse start(Long orderId, String phone) {
		User actor = access.findUser(phone);
		CustomerOrder o = access.lock(orderId);
		DeliveryAttempt a = access.myActive(orderId, actor.getId());
		requireStatus(o, OrderStatus.PACKED);
		requireAttempt(a, DeliveryStatus.ASSIGNED);

		a.setStatus(DeliveryStatus.OUT_FOR_DELIVERY);
		a.setStartedAt(LocalDateTime.now());
		OrderStatus prevOrder = o.getStatus();
		OrderDeliveryStatus prevDel = o.getDeliveryStatus();
		o.setStatus(OrderStatus.OUT_FOR_DELIVERY);
		o.setDeliveryStatus(OrderDeliveryStatus.OUT_FOR_DELIVERY);
		if (orderAuditService != null) {
			orderAuditService.recordTransition(o, "ORDER", prevOrder.name(), OrderStatus.OUT_FOR_DELIVERY.name(),
					actor.getId(), actor.getPhone(), "DELIVERY", "Delivery started");
			orderAuditService.recordTransition(o, "DELIVERY", prevDel != null ? prevDel.name() : null,
					OrderDeliveryStatus.OUT_FOR_DELIVERY.name(), actor.getId(), actor.getPhone(), "DELIVERY",
					"Delivery started by " + actor.getFullName());
		}

		access.recordAudit(
				orderId,
				a.getId(),
				"STARTED",
				DeliveryStatus.ASSIGNED.name(),
				DeliveryStatus.OUT_FOR_DELIVERY.name(),
				actor,
				"Delivery started by " + actor.getFullName());

		tellScreens(o);
		return AttemptResponse.from(a);
	}

	// ---------- Task 2: Delivery OTP Generation, Verification & Manual Override ----------

	/**
	 * The delivery code for the customer who owns the order, shown on their order page. The same code comes back until it
	 * runs out, unless the customer asks for a {@code fresh} one.
	 */
	@Transactional
	public DeliveryDtos.CustomerDeliveryOtpResponse issueCustomerOtp(Long orderId, String customerPhone, boolean fresh) {
		return codes.issueCustomerOtp(orderId, customerPhone, fresh);
	}

	@Transactional
	public OtpIssueResponse issueOtp(Long orderId, String actorPhone) {
		return codes.issueOtp(orderId, actorPhone);
	}

	@Transactional(noRollbackFor = BadRequestException.class)
	public OtpVerifyResponse verifyOtp(Long orderId, String otpCode, String actorPhone) {
		return codes.verifyOtp(orderId, otpCode, actorPhone);
	}

	@Transactional
	public OtpVerifyResponse manualOtpOverride(Long orderId, String reason, String actorPhone) {
		return codes.manualOtpOverride(orderId, reason, actorPhone);
	}

	// ---------- Task 3: Proof of Delivery Photo Upload & Controlled Access ----------

	@Transactional
	public DeliveryEvidenceResponse uploadProofPhoto(
			Long orderId,
			byte[] fileBytes,
			String originalFilename,
			String deliveryNote,
			String actorPhone) {
		return photos.uploadProofPhoto(orderId, fileBytes, originalFilename, deliveryNote, actorPhone);
	}

	@Transactional(readOnly = true)
	public List<DeliveryEvidenceResponse> listEvidences(Long orderId, String actorPhone) {
		return photos.listEvidences(orderId, actorPhone);
	}

	public record LoadedProofPhoto(byte[] bytes, String mimeType, String sha256Checksum) {
	}

	@Transactional(readOnly = true)
	public LoadedProofPhoto loadEvidencePhoto(Long orderId, Long evidenceId, String actorPhone) {
		return photos.loadEvidencePhoto(orderId, evidenceId, actorPhone);
	}

	// ---------- Delivery Completion & Failure ----------

	@Transactional
	public AttemptResponse deliver(Long orderId, CollectionRequest req, String phone) {
		User actor = access.findUser(phone);
		CustomerOrder o = access.lock(orderId);
		DeliveryAttempt a = access.myActive(orderId, actor.getId());
		requireStatus(o, OrderStatus.OUT_FOR_DELIVERY);
		requireAttempt(a, DeliveryStatus.OUT_FOR_DELIVERY);

		// The customer's code (or a shop-approved override) is the proof of handover.
		// A recipient name alone is not accepted: the rider could type anything.
		if (codes.inUse() && !a.isOtpVerified()) {
			throw new BadRequestException("Enter the customer's delivery code for order #" + orderId
					+ ", or ask the shop to approve delivery without it.");
		}
		if (req != null && req.deliveryNote() != null && !req.deliveryNote().isBlank()) {
			a.setDeliveryNote(req.deliveryNote().trim());
		}
		if (requirePodPhoto && photos.missingFor(a)) {
			throw new BadRequestException(
					"Proof of delivery photograph is required before marking order #" + orderId + " as DELIVERED.");
		}

		// any failure here rolls back the whole delivery
		paymentService.collectOnDelivery(o, actor.getId(), req);

		a.setStatus(DeliveryStatus.DELIVERED);
		a.setFinishedAt(LocalDateTime.now());
		OrderStatus prevOrder = o.getStatus();
		OrderDeliveryStatus prevDel = o.getDeliveryStatus();
		o.setStatus(OrderStatus.DELIVERED);
		o.setDeliveryStatus(OrderDeliveryStatus.DELIVERED);
		if (orderAuditService != null) {
			orderAuditService.recordTransition(o, "ORDER", prevOrder.name(), OrderStatus.DELIVERED.name(),
					actor.getId(), actor.getPhone(), "DELIVERY", "Order delivered");
			orderAuditService.recordTransition(o, "DELIVERY", prevDel != null ? prevDel.name() : null,
					OrderDeliveryStatus.DELIVERED.name(), actor.getId(), actor.getPhone(), "DELIVERY",
					"Order delivered");
		}
		codes.invalidateActiveOtps(orderId);
		if (loyaltyService != null) {
			loyaltyService.awardForDeliveredOrder(o);
		}

		access.recordAudit(
				orderId,
				a.getId(),
				"DELIVERED",
				DeliveryStatus.OUT_FOR_DELIVERY.name(),
				DeliveryStatus.DELIVERED.name(),
				actor,
				"Order delivered (verification: " + (a.getOtpVerificationMethod() != null ? a.getOtpVerificationMethod() : "LEGACY")
						+ (req != null && req.recipientName() != null && !req.recipientName().isBlank()
								? ", received by: " + req.recipientName().trim() : "") + ")");

		tellScreens(o);
		return AttemptResponse.from(a);
	}

	@Transactional
	public AttemptResponse fail(Long orderId, String reason, String phone) {
		User actor = access.findUser(phone);
		CustomerOrder o = access.lock(orderId);
		DeliveryAttempt a = access.myActive(orderId, actor.getId());
		requireStatus(o, OrderStatus.OUT_FOR_DELIVERY);
		requireAttempt(a, DeliveryStatus.OUT_FOR_DELIVERY);

		if (reason == null || reason.isBlank()) {
			throw new BadRequestException("Failure reason is required");
		}

		a.setStatus(DeliveryStatus.FAILED);
		a.setFinishedAt(LocalDateTime.now());
		a.setFailureReason(reason.trim());
		OrderStatus prevOrder = o.getStatus();
		OrderDeliveryStatus prevDel = o.getDeliveryStatus();
		o.setStatus(OrderStatus.PACKED); // back to packed; stock is untouched
		o.setDeliveryStatus(OrderDeliveryStatus.FAILED);
		if (orderAuditService != null) {
			orderAuditService.recordTransition(o, "ORDER", prevOrder.name(), OrderStatus.PACKED.name(),
					actor.getId(), actor.getPhone(), "DELIVERY", "Delivery failed: " + reason.trim());
			orderAuditService.recordTransition(o, "DELIVERY", prevDel != null ? prevDel.name() : null,
					OrderDeliveryStatus.FAILED.name(), actor.getId(), actor.getPhone(), "DELIVERY",
					"Delivery failed: " + reason.trim());
		}
		codes.invalidateActiveOtps(orderId);

		access.recordAudit(
				orderId,
				a.getId(),
				"FAILED",
				DeliveryStatus.OUT_FOR_DELIVERY.name(),
				DeliveryStatus.FAILED.name(),
				actor,
				"Delivery failed: " + reason.trim());

		tellScreens(o);
		return AttemptResponse.from(a);
	}

	// ---------- helpers ----------

	/** Everybody who looks at this order right now sees the step without reloading. */
	private void tellScreens(CustomerOrder o) {
		if (screens != null) screens.publishAfterCommit(o, "DELIVERY_UPDATED");
	}

	private void tellRider(Long riderId, Long orderId, boolean given) {
		if (push != null && riderId != null) push.riderDelivery(riderId, orderId, given);
	}

	private void requireStatus(CustomerOrder o, OrderStatus expected) {
		if (o.getStatus() != expected) {
			throw new InvalidOrderStateException("Order is " + o.getStatus() + ", expected " + expected);
		}
	}

	private void requireAttempt(DeliveryAttempt a, DeliveryStatus expected) {
		if (a.getStatus() != expected) {
			throw new InvalidOrderStateException("Delivery is " + a.getStatus() + ", expected " + expected);
		}
	}
}
