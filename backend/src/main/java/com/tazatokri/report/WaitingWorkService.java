package com.tazatokri.report;

import java.time.Clock;
import java.time.LocalDate;
import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.tazatokri.auth.PasswordHelpService;
import com.tazatokri.complaint.OrderComplaint;
import com.tazatokri.complaint.OrderComplaintRepository;
import com.tazatokri.delivery.DeliveryAttemptRepository;
import com.tazatokri.order.CustomerOrderRepository;
import com.tazatokri.order.OrderStatus;

/** What waits for somebody in the shop right now: the staff menu shows these numbers beside its pages. */
@Service
public class WaitingWorkService {

	/**
	 * @param orders     today's orders to confirm or pack
	 * @param riders     today's packed orders that no rider has yet
	 * @param complaints complaints nobody answered
	 * @param help       people who forgot their password; only the owner can help them, so 0 for staff
	 */
	public record WaitingWork(long orders, long riders, long complaints, long help) {
	}

	private final CustomerOrderRepository orders;
	private final DeliveryAttemptRepository deliveries;
	private final OrderComplaintRepository complaints;
	private final PasswordHelpService passwords;
	private final Clock clock;

	public WaitingWorkService(CustomerOrderRepository orders, DeliveryAttemptRepository deliveries,
			OrderComplaintRepository complaints, PasswordHelpService passwords, Clock clock) {
		this.orders = orders;
		this.deliveries = deliveries;
		this.complaints = complaints;
		this.passwords = passwords;
		this.clock = clock;
	}

	@Transactional(readOnly = true)
	public WaitingWork now(boolean forOwner) {
		// Tomorrow too: an order placed at night is for tomorrow morning and must not wait unseen.
		LocalDate until = LocalDate.now(clock).plusDays(1);
		return new WaitingWork(
				orders.countByDeliveryDateLessThanEqualAndStatusIn(until, List.of(OrderStatus.PLACED, OrderStatus.CONFIRMED)),
				deliveries.countPackedWithoutRider(until),
				complaints.countByStatus(OrderComplaint.Status.OPEN),
				forOwner ? passwords.open().size() : 0);
	}
}
