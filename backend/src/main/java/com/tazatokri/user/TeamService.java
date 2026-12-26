package com.tazatokri.user;

import java.time.LocalDate;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.tazatokri.common.BadRequestException;
import com.tazatokri.common.ResourceNotFoundException;
import com.tazatokri.delivery.DeliveryAttemptRepository;
import com.tazatokri.delivery.DeliveryStatus;
import com.tazatokri.payment.PaymentRepository;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;

/** The people who work here: the owner sees every login, changes a worker's name or work, and stops a login. */
@Service
public class TeamService {

	private static final Logger log = LoggerFactory.getLogger(TeamService.class);
	private static final Set<Role> WORK = Set.of(Role.STAFF, Role.DELIVERY);

	public record TeamMember(Long id, String fullName, String phone, Set<Role> roles, String avatar, boolean active,
			LocalDate memberSince) {

		static TeamMember of(User u) {
			return new TeamMember(u.getId(), u.getFullName(), u.getPhone(), u.getRoles(), u.getAvatar(), u.isActive(),
					u.getCreatedAt() == null ? null : u.getCreatedAt().toLocalDate());
		}
	}

	public record ChangeWorkerRequest(
			@NotBlank(message = "Name is required") @Size(max = 100) String fullName,
			@NotEmpty(message = "Choose staff, delivery or both") Set<Role> roles) {
	}

	private final UserRepository users;
	private final DeliveryAttemptRepository deliveries;
	private final PaymentRepository payments;

	public TeamService(UserRepository users, DeliveryAttemptRepository deliveries, PaymentRepository payments) {
		this.users = users;
		this.deliveries = deliveries;
		this.payments = payments;
	}

	@Transactional(readOnly = true)
	public List<TeamMember> team() {
		return users.findTeam(Set.of(Role.OWNER, Role.STAFF, Role.DELIVERY)).stream().map(TeamMember::of).toList();
	}

	@Transactional
	public TeamMember change(Long id, ChangeWorkerRequest request) {
		if (!WORK.containsAll(request.roles())) {
			throw new BadRequestException("Choose staff, delivery or both");
		}
		User worker = worker(id);
		if (worker.getRoles().contains(Role.DELIVERY) && !request.roles().contains(Role.DELIVERY)) {
			checkNothingLeftToDeliver(id);
		}
		Set<Role> roles = new HashSet<>(request.roles());
		if (worker.getRoles().contains(Role.CUSTOMER)) {
			roles.add(Role.CUSTOMER);
		}
		worker.setRoles(roles);
		worker.setFullName(request.fullName().trim().replaceAll("\\s+", " "));
		return TeamMember.of(users.save(worker));
	}

	/** Every request checks the login again, so a worker who is switched off is out at once. */
	@Transactional
	public TeamMember switchLogin(Long id, boolean on) {
		User worker = worker(id);
		worker.setActive(on);
		log.info("Login of worker {} switched {} by the owner", id, on ? "on" : "off");
		return TeamMember.of(users.save(worker));
	}

	private User worker(Long id) {
		return users.findById(id).filter(User::isWorker)
				.orElseThrow(() -> new ResourceNotFoundException("No staff member or rider with this number"));
	}

	/** Somebody who is no rider any more leaves the riders page, and with it the cash they still hold. */
	private void checkNothingLeftToDeliver(Long id) {
		Collection<DeliveryStatus> open = List.of(DeliveryStatus.ASSIGNED, DeliveryStatus.OUT_FOR_DELIVERY);
		if (!deliveries.findByDeliveryUserIdAndStatusInOrderByIdAsc(id, open).isEmpty()) {
			throw new BadRequestException("This rider still has orders. Give them to another rider first.");
		}
		if (payments.sumUnsettledCashByRider(id).signum() > 0) {
			throw new BadRequestException("This rider still has cash of the shop. Take it first, on the riders page.");
		}
	}
}
