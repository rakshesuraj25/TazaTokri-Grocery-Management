package com.tazatokri.order;

import java.time.LocalDateTime;
import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import com.tazatokri.payment.PaymentCheckService;
import com.tazatokri.user.UserRepository;

@Service
public class OrderExpiryService {

	private static final Logger log = LoggerFactory.getLogger(OrderExpiryService.class);

	private final CustomerOrderRepository orders;
	private final UserRepository users;
	private final OrderFlowService flow;
	private final PaymentCheckService checks;
	private final TransactionTemplate tx;
	private final long holdPlusGraceMinutes;

	public OrderExpiryService(CustomerOrderRepository orders, UserRepository users,
			OrderFlowService flow, PaymentCheckService checks, TransactionTemplate tx,
			@Value("${app.order.payment-hold-minutes}") long holdMinutes,
			@Value("${app.order.expiry-grace-minutes}") long graceMinutes) {
		this.orders = orders;
		this.users = users;
		this.flow = flow;
		this.checks = checks;
		this.tx = tx;
		this.holdPlusGraceMinutes = holdMinutes + graceMinutes;
	}

	/**
	 * Looks at every order that waits for its online payment. Paid ones are placed within a minute or two, also when
	 * the customer's phone never told us. The others are cancelled when their time is over.
	 * Returns how many orders were expired. One failure does not stop the others.
	 */
	public int expireUnpaid() {
		LocalDateTime now = LocalDateTime.now();
		List<Long> waiting = orders.findExpiredPendingIds(now.minusMinutes(1));
		if (waiting.isEmpty()) {
			return 0;
		}
		List<Long> overdue = orders.findExpiredPendingIds(now.minusMinutes(holdPlusGraceMinutes));
		int expired = 0;
		for (Long id : waiting) {
			try {
				// a failure here throws: we do not cancel when we cannot be sure
				if (checks.applyIfPaid(id)) {
					log.info("Order {} was paid; the customer's phone had not told us", id);
					continue;
				}
				if (!overdue.contains(id)) {
					continue;
				}
				Boolean result = tx.execute(status -> expireOne(id));
				if (Boolean.TRUE.equals(result)) {
					expired++;
				}
			} catch (Exception e) {
				log.error("Could not check the payment of order {}, will retry next run", id, e);
			}
		}
		return expired;
	}

	private boolean expireOne(Long id) {
		// lock first, then re-check: it may have been paid since the list was read
		CustomerOrder o = orders.findByIdForUpdate(id).orElse(null);
		if (o == null || o.getStatus() != OrderStatus.PENDING_PAYMENT) {
			return false;
		}

		String phone = users.findById(o.getCustomerId()).orElseThrow().getPhone();
		flow.expireLocked(o, phone);
		log.info("Order {} expired (unpaid)", id);
		return true;
	}
}