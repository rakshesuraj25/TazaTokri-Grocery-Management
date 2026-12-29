package com.tazatokri.payment;

import java.util.List;

import org.springframework.stereotype.Service;

import com.tazatokri.common.ResourceNotFoundException;
import com.tazatokri.order.CustomerOrder;
import com.tazatokri.order.CustomerOrderRepository;
import com.tazatokri.order.OrderStatus;
import com.tazatokri.user.UserRepository;

/**
 * Asks Razorpay itself whether an order was paid. Needed on phones: the payment app opens on top, and the shop page
 * that should report the payment is sometimes closed by the phone meanwhile.
 * Razorpay is asked outside a transaction, so a slow answer holds no database connection.
 */
@Service
public class PaymentCheckService {

	/** Also tries marked as failed: a second try in the same Razorpay window has the same number and may have worked. */
	private static final List<PaymentStatus> NOT_PAID = List.of(PaymentStatus.PENDING, PaymentStatus.FAILED);

	private final PaymentRepository payments;
	private final CustomerOrderRepository orders;
	private final UserRepository users;
	private final RazorpayGateway gateway;
	private final OnlinePaymentService online;

	public PaymentCheckService(PaymentRepository payments, CustomerOrderRepository orders, UserRepository users,
			RazorpayGateway gateway, OnlinePaymentService online) {
		this.payments = payments;
		this.orders = orders;
		this.users = users;
		this.gateway = gateway;
		this.online = online;
	}

	/** For the customer who waits on the order page. */
	public OnlinePaymentService.VerifyResult check(Long orderId, String customerPhone) {
		CustomerOrder order = ownOrder(orderId, customerPhone);
		if (order.getStatus() == OrderStatus.PENDING_PAYMENT && applyIfPaid(orderId)) {
			order = ownOrder(orderId, customerPhone);
		}
		return new OnlinePaymentService.VerifyResult(order.getId(), order.getStatus());
	}

	/** True when Razorpay has the money for this order; the order is then placed. */
	public boolean applyIfPaid(Long orderId) {
		if (!gateway.isConfigured()) return false;
		for (Payment one : payments.findByOrderIdAndMethodAndKindAndStatusInOrderByIdAsc(orderId,
				PaymentMethod.RAZORPAY, PaymentKind.COLLECTION, NOT_PAID)) {
			var paid = gateway.findCapturedPayment(one.getReference());
			if (paid.isPresent()) {
				online.handleCaptured(one.getReference(), paid.get().id(), paid.get().amountPaise());
				return true;
			}
		}
		return false;
	}

	private CustomerOrder ownOrder(Long orderId, String phone) {
		Long customer = users.findByPhone(phone).map(u -> u.getId()).orElse(null);
		return orders.findById(orderId)
				.filter(o -> o.getCustomerId().equals(customer))
				.orElseThrow(() -> new ResourceNotFoundException("Order not found: " + orderId));
	}
}
