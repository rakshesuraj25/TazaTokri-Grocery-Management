package com.tazatokri.payment;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.transaction.support.TransactionCallback;
import org.springframework.transaction.support.TransactionTemplate;

import com.tazatokri.common.ResourceNotFoundException;
import com.tazatokri.order.CustomerOrder;
import com.tazatokri.order.CustomerOrderRepository;
import com.tazatokri.order.OrderExpiryService;
import com.tazatokri.order.OrderFlowService;
import com.tazatokri.order.OrderStatus;
import com.tazatokri.user.User;
import com.tazatokri.user.UserRepository;

/** A payment that the customer's phone never reported must still reach the shop, and quickly. */
class PaymentCheckTests {

	private final PaymentRepository payments = mock(PaymentRepository.class);
	private final CustomerOrderRepository orders = mock(CustomerOrderRepository.class);
	private final UserRepository users = mock(UserRepository.class);
	private final RazorpayGateway gateway = mock(RazorpayGateway.class);
	private final OnlinePaymentService online = mock(OnlinePaymentService.class);
	private final OrderFlowService flow = mock(OrderFlowService.class);
	private final TransactionTemplate tx = mock(TransactionTemplate.class);

	private final PaymentCheckService checks = new PaymentCheckService(payments, orders, users, gateway, online);
	private final OrderExpiryService expiry = new OrderExpiryService(orders, users, flow, checks, tx, 15, 2);
	private final CustomerOrder order = new CustomerOrder();

	@BeforeEach
	void anOrderThatWaitsForItsPayment() {
		order.setId(7L);
		order.setCustomerId(1L);
		order.setStatus(OrderStatus.PENDING_PAYMENT);
		User customer = new User();
		customer.setId(1L);
		customer.setPhone("9000000001");
		when(users.findByPhone("9000000001")).thenReturn(Optional.of(customer));
		when(users.findById(1L)).thenReturn(Optional.of(customer));
		when(orders.findById(7L)).thenReturn(Optional.of(order));
		when(orders.findByIdForUpdate(7L)).thenReturn(Optional.of(order));
		when(gateway.isConfigured()).thenReturn(true);
		when(gateway.findCapturedPayment(anyString())).thenReturn(Optional.empty());
		when(payments.findByOrderIdAndMethodAndKindAndStatusInOrderByIdAsc(eq(7L), any(), any(), any()))
				.thenReturn(List.of(attempt("first", PaymentStatus.FAILED), attempt("second", PaymentStatus.PENDING)));
		when(tx.execute(any())).thenAnswer(call -> call.<TransactionCallback<?>>getArgument(0).doInTransaction(null));
	}

	private static Payment attempt(String reference, PaymentStatus status) {
		Payment p = new Payment();
		p.setOrderId(7L);
		p.setReference(reference);
		p.setStatus(status);
		return p;
	}

	private void razorpayHasTheMoneyFor(String reference) {
		when(gateway.findCapturedPayment(reference))
				.thenReturn(Optional.of(new RazorpayGateway.CapturedPayment("pay_1", 15000)));
		org.mockito.Mockito.doAnswer(call -> {
			order.setStatus(OrderStatus.PLACED);
			return null;
		}).when(online).handleCaptured(reference, "pay_1", 15000);
	}

	/** The job asks once for "older than 1" and once for "older than 17". */
	private void theOrderIsMinutesOld(int age) {
		org.mockito.Mockito.doAnswer(call -> {
			LocalDateTime before = call.getArgument(0);
			return LocalDateTime.now().minusMinutes(age).isBefore(before) ? List.of(7L) : List.of();
		}).when(orders).findExpiredPendingIds(any());
	}

	@Test
	void theCustomersPageFindsThePaymentAlsoWhenTheFirstTryFailed() {
		assertEquals(OrderStatus.PENDING_PAYMENT, checks.check(7L, "9000000001").status());
		razorpayHasTheMoneyFor("first");
		assertEquals(OrderStatus.PLACED, checks.check(7L, "9000000001").status());
	}

	@Test
	void nobodyCanAskAboutAnotherPersonsOrder() {
		assertThrows(ResourceNotFoundException.class, () -> checks.check(7L, "9000000002"));
		verify(gateway, never()).findCapturedPayment(anyString());
	}

	@Test
	void theJobPlacesAPaidOrderAfterAMinuteOrTwo() {
		theOrderIsMinutesOld(3);
		razorpayHasTheMoneyFor("second");
		assertEquals(0, expiry.expireUnpaid());
		assertEquals(OrderStatus.PLACED, order.getStatus());
		verify(flow, never()).expireLocked(any(), any());
	}

	@Test
	void anUnpaidOrderIsOnlyCancelledWhenItsTimeIsOver() {
		theOrderIsMinutesOld(3);
		assertEquals(0, expiry.expireUnpaid());
		verify(flow, never()).expireLocked(any(), any());

		theOrderIsMinutesOld(18);
		assertEquals(1, expiry.expireUnpaid());
		verify(flow).expireLocked(order, "9000000001");
	}

	@Test
	void nothingIsCancelledWhileRazorpayDoesNotAnswer() {
		theOrderIsMinutesOld(18);
		when(gateway.findCapturedPayment(anyString())).thenThrow(new RuntimeException("no answer"));
		assertEquals(0, expiry.expireUnpaid());
		verify(flow, never()).expireLocked(any(), any());
	}

	@Test
	void withoutKeysNobodyIsAsked() {
		when(gateway.isConfigured()).thenReturn(false);
		assertFalse(checks.applyIfPaid(7L));
		verify(online, never()).handleCaptured(any(), any(), anyLong());
	}
}
