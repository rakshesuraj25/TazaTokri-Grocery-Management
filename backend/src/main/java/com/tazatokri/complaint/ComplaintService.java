package com.tazatokri.complaint;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.tazatokri.common.BadRequestException;
import com.tazatokri.common.DuplicateResourceException;
import com.tazatokri.common.InvalidOrderStateException;
import com.tazatokri.common.ResourceNotFoundException;
import com.tazatokri.delivery.DeliveryAttempt;
import com.tazatokri.delivery.DeliveryAttemptRepository;
import com.tazatokri.delivery.DeliveryService;
import com.tazatokri.delivery.DeliveryStatus;
import com.tazatokri.delivery.ProofStorageProvider;
import com.tazatokri.order.CustomerOrder;
import com.tazatokri.order.CustomerOrderRepository;
import com.tazatokri.order.OrderItem;
import com.tazatokri.order.OrderStatus;
import com.tazatokri.payment.Payment;
import com.tazatokri.payment.PaymentKind;
import com.tazatokri.payment.PaymentMethod;
import com.tazatokri.payment.PaymentRepository;
import com.tazatokri.payment.PaymentStatus;
import com.tazatokri.push.PushService;
import com.tazatokri.user.User;
import com.tazatokri.user.UserRepository;

/**
 * Complaints about delivered orders. Rules agreed with the owner:
 * reported within 24 hours of delivery, photo required, approved by OWNER or STAFF,
 * online orders refunded through Razorpay, cash-on-delivery orders paid back by the owner over UPI.
 * Reported items stay with the customer, so stock is never changed here.
 */
@Service
public class ComplaintService {

	static final Duration REPORT_WINDOW = Duration.ofHours(24);

	private final OrderComplaintRepository complaints;
	private final CustomerOrderRepository orders;
	private final DeliveryAttemptRepository attempts;
	private final PaymentRepository payments;
	private final UserRepository users;
	private final ProofStorageProvider storage;
	private final Clock clock;

	public ComplaintService(OrderComplaintRepository complaints, CustomerOrderRepository orders,
			DeliveryAttemptRepository attempts, PaymentRepository payments, UserRepository users,
			ProofStorageProvider storage, Clock clock) {
		this.complaints = complaints;
		this.orders = orders;
		this.attempts = attempts;
		this.payments = payments;
		this.users = users;
		this.storage = storage;
		this.clock = clock;
	}

	/** Phone alert to the shop. Optional, so tests without it keep working. */
	private PushService push;

	@Autowired(required = false)
	public void setPush(PushService push) {
		this.push = push;
	}

	// ---------- customer ----------

	@Transactional
	public ComplaintResponse submit(Long orderId, List<Long> vegetableIds, String description, byte[] photo,
			String customerPhone) {
		User customer = user(customerPhone);
		CustomerOrder order = orders.findWithDetailsByIdAndCustomerId(orderId, customer.getId())
				.orElseThrow(() -> new ResourceNotFoundException("Order not found: " + orderId));
		if (order.getStatus() != OrderStatus.DELIVERED) {
			throw new InvalidOrderStateException("Only a delivered order can be reported");
		}
		LocalDateTime deliveredAt = deliveredAt(orderId)
				.orElseThrow(() -> new InvalidOrderStateException("Delivery time is not recorded for this order"));
		if (LocalDateTime.now(clock).isAfter(deliveredAt.plus(REPORT_WINDOW))) {
			throw new BadRequestException("Problems must be reported within 24 hours of delivery");
		}
		if (complaints.findByOrderId(orderId).isPresent()) {
			throw new DuplicateResourceException("A problem has already been reported for this order");
		}
		String text = description == null ? "" : description.trim();
		if (text.length() < 10 || text.length() > 500) {
			throw new BadRequestException("Describe the problem in 10 to 500 characters");
		}
		Set<Long> chosen = vegetableIds == null ? Set.of() : new LinkedHashSet<>(vegetableIds);
		if (chosen.isEmpty()) {
			throw new BadRequestException("Choose at least one item");
		}
		// an order has one line per vegetable
		Map<Long, OrderItem> byVegetable = order.getItems().stream()
				.collect(Collectors.toMap(i -> i.getVegetable().getId(), Function.identity()));
		Set<Long> selected = new LinkedHashSet<>();
		BigDecimal requested = BigDecimal.ZERO;
		for (Long vegetableId : chosen) {
			OrderItem item = byVegetable.get(vegetableId);
			if (item == null) {
				throw new BadRequestException("Item " + vegetableId + " is not part of this order");
			}
			selected.add(item.getId());
			requested = requested.add(lineTotal(item));
		}
		if (requested.signum() <= 0) {
			throw new BadRequestException("The chosen items were not charged");
		}

		ProofStorageProvider.StoredProofFile stored = storage.storeImage(photo, "complaints/", "Complaint photo");

		OrderComplaint c = new OrderComplaint();
		c.setOrderId(orderId);
		c.setCustomerId(customer.getId());
		c.setDescription(text);
		c.setRequestedAmount(requested.setScale(2, RoundingMode.HALF_UP));
		c.setPhotoStorageProvider(stored.storageProvider());
		c.setPhotoStorageKey(stored.storageKey());
		c.setPhotoMimeType(stored.detectedMimeType());
		c.setPhotoSha256(stored.sha256Checksum());
		c.setCreatedAt(LocalDateTime.now(clock));
		c.setOrderItemIds(selected);
		try {
			complaints.saveAndFlush(c);
		} catch (DataIntegrityViolationException e) {
			// two submissions at once: the unique key on order_id keeps only the first
			throw new DuplicateResourceException("A problem has already been reported for this order");
		}
		if (push != null) push.problemReported(orderId, c.getRequestedAmount());
		return toResponse(c, order, customer);
	}

	@Transactional(readOnly = true)
	public Optional<ComplaintResponse> getForCustomer(Long orderId, String customerPhone) {
		User customer = user(customerPhone);
		CustomerOrder order = orders.findWithDetailsByIdAndCustomerId(orderId, customer.getId())
				.orElseThrow(() -> new ResourceNotFoundException("Order not found: " + orderId));
		return complaints.findByOrderId(orderId).map(c -> toResponse(c, order, customer));
	}

	@Transactional(readOnly = true)
	public DeliveryService.LoadedProofPhoto photoForCustomer(Long orderId, String customerPhone) {
		User customer = user(customerPhone);
		OrderComplaint c = complaints.findByOrderId(orderId)
				.filter(x -> x.getCustomerId().equals(customer.getId()))
				.orElseThrow(() -> new ResourceNotFoundException("Complaint not found"));
		return photo(c);
	}

	// ---------- shop ----------

	@Transactional(readOnly = true)
	public List<ComplaintResponse> list(OrderComplaint.Status status) {
		List<OrderComplaint> found = status != null
				? complaints.findByStatusOrderByCreatedAtDescIdDesc(status)
				: complaints.findTop100ByOrderByCreatedAtDescIdDesc();
		if (found.isEmpty()) {
			return List.of();
		}
		Map<Long, CustomerOrder> ordersById = orders
				.findWithDetailsByIdIn(found.stream().map(OrderComplaint::getOrderId).toList()).stream()
				.collect(Collectors.toMap(CustomerOrder::getId, Function.identity()));
		Map<Long, User> usersById = users
				.findAllById(found.stream().map(OrderComplaint::getCustomerId).distinct().toList()).stream()
				.collect(Collectors.toMap(User::getId, Function.identity()));
		return found.stream()
				.map(c -> toResponse(c, ordersById.get(c.getOrderId()), usersById.get(c.getCustomerId())))
				.toList();
	}

	@Transactional(readOnly = true)
	public DeliveryService.LoadedProofPhoto photoForShop(Long complaintId) {
		return photo(complaints.findById(complaintId)
				.orElseThrow(() -> new ResourceNotFoundException("Complaint not found: " + complaintId)));
	}

	@Transactional
	public ComplaintResponse approve(Long complaintId, BigDecimal amount, String upiReference, String note,
			String actorPhone) {
		User actor = user(actorPhone);
		OrderComplaint c = openForUpdate(complaintId);
		if (amount == null || amount.signum() <= 0) {
			throw new BadRequestException("Enter the amount to refund");
		}
		BigDecimal refund = amount.setScale(2, RoundingMode.HALF_UP);
		if (refund.compareTo(c.getRequestedAmount()) > 0) {
			throw new BadRequestException("Refund cannot be more than the reported items cost (Rs "
					+ c.getRequestedAmount().toPlainString() + ")");
		}
		if (refund.compareTo(payments.netPaid(c.getOrderId())) > 0) {
			throw new BadRequestException("Refund cannot be more than what the customer has paid for this order");
		}

		Payment p = new Payment();
		p.setOrderId(c.getOrderId());
		p.setKind(PaymentKind.REFUND);
		p.setAmount(refund);
		if (paidOnline(c.getOrderId())) {
			// the scheduled refund job sends it to Razorpay; failures show on the Payments page
			p.setMethod(PaymentMethod.RAZORPAY);
			p.setStatus(PaymentStatus.PENDING);
			c.setRefundMethod(OrderComplaint.RefundMethod.RAZORPAY);
		} else {
			String ref = upiReference == null ? "" : upiReference.trim();
			if (ref.length() < 4 || ref.length() > 100) {
				throw new BadRequestException("Pay the customer by UPI first, then enter the UPI reference");
			}
			p.setMethod(PaymentMethod.UPI_QR);
			p.setStatus(PaymentStatus.SUCCESS);
			p.setReference(ref);
			c.setRefundMethod(OrderComplaint.RefundMethod.UPI_MANUAL);
			c.setUpiReference(ref);
		}
		payments.save(p);

		c.setStatus(OrderComplaint.Status.APPROVED);
		c.setApprovedAmount(refund);
		resolve(c, note, actor);
		return toResponse(c, orders.findWithDetailsById(c.getOrderId()).orElse(null),
				users.findById(c.getCustomerId()).orElse(null));
	}

	@Transactional
	public ComplaintResponse reject(Long complaintId, String note, String actorPhone) {
		User actor = user(actorPhone);
		OrderComplaint c = openForUpdate(complaintId);
		if (note == null || note.trim().length() < 5) {
			throw new BadRequestException("Give the customer a reason (at least 5 characters)");
		}
		c.setStatus(OrderComplaint.Status.REJECTED);
		resolve(c, note, actor);
		return toResponse(c, orders.findWithDetailsById(c.getOrderId()).orElse(null),
				users.findById(c.getCustomerId()).orElse(null));
	}

	// ---------- helpers ----------

	private OrderComplaint openForUpdate(Long complaintId) {
		OrderComplaint c = complaints.findByIdForUpdate(complaintId)
				.orElseThrow(() -> new ResourceNotFoundException("Complaint not found: " + complaintId));
		if (c.getStatus() != OrderComplaint.Status.OPEN) {
			throw new InvalidOrderStateException("This complaint has already been " + c.getStatus().name().toLowerCase());
		}
		return c;
	}

	private void resolve(OrderComplaint c, String note, User actor) {
		String clean = note == null ? null : note.trim();
		if (clean != null && clean.length() > 255) {
			throw new BadRequestException("Note must be 255 characters or fewer");
		}
		c.setResolutionNote(clean == null || clean.isEmpty() ? null : clean);
		c.setResolvedBy(actor.getId());
		c.setResolvedAt(LocalDateTime.now(clock));
	}

	private boolean paidOnline(Long orderId) {
		return payments.findFirstByOrderIdAndMethodAndKindAndStatus(
				orderId, PaymentMethod.RAZORPAY, PaymentKind.COLLECTION, PaymentStatus.SUCCESS).isPresent();
	}

	private Optional<LocalDateTime> deliveredAt(Long orderId) {
		return attempts.findByOrderIdOrderByIdAsc(orderId).stream()
				.filter(a -> a.getStatus() == DeliveryStatus.DELIVERED && a.getFinishedAt() != null)
				.map(DeliveryAttempt::getFinishedAt)
				.max(Comparator.naturalOrder());
	}

	private static BigDecimal lineTotal(OrderItem item) {
		BigDecimal total = item.getFinalLineTotal() != null ? item.getFinalLineTotal() : item.getEstimatedLineTotal();
		return total == null ? BigDecimal.ZERO : total;
	}

	private DeliveryService.LoadedProofPhoto photo(OrderComplaint c) {
		return new DeliveryService.LoadedProofPhoto(storage.loadProofImage(c.getPhotoStorageKey()),
				c.getPhotoMimeType(), c.getPhotoSha256());
	}

	private User user(String phone) {
		return users.findByPhone(phone).orElseThrow(() -> new BadRequestException("Unknown user"));
	}

	private ComplaintResponse toResponse(OrderComplaint c, CustomerOrder order, User customer) {
		List<ComplaintResponse.Item> items = order == null ? List.of() : order.getItems().stream()
				.filter(i -> c.getOrderItemIds().contains(i.getId()))
				.map(i -> new ComplaintResponse.Item(i.getVegetable().getId(), i.getVegetable().getNameEn(),
						i.getActualQuantity() != null ? i.getActualQuantity() : i.getQuantity(), lineTotal(i)))
				.toList();
		return new ComplaintResponse(c.getId(), c.getOrderId(), c.getCustomerId(),
				customer != null ? customer.getFullName() : null,
				customer != null ? customer.getPhone() : null,
				c.getStatus(), c.getDescription(), items, c.getRequestedAmount(), c.getApprovedAmount(),
				c.getRefundMethod(), paidOnline(c.getOrderId()), c.getUpiReference(), c.getResolutionNote(),
				c.getResolvedAt(), c.getCreatedAt());
	}
}
