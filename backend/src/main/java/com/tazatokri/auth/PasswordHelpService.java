package com.tazatokri.auth;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.tazatokri.common.BadRequestException;
import com.tazatokri.common.DuplicateResourceException;
import com.tazatokri.common.InvalidCredentialsException;
import com.tazatokri.common.ResourceNotFoundException;
import com.tazatokri.push.PushService;
import com.tazatokri.user.Role;
import com.tazatokri.user.User;
import com.tazatokri.user.UserRepository;

/**
 * Password reset and a new phone number without paid messages: the owner makes a one-time code and sends it from the
 * shop's own WhatsApp. For a forgotten password it goes to the number on the account, for a new number to that new
 * number. The code works once, for a short time, with a few tries, and only for what it was made for.
 * Owner accounts are left out on purpose: this must not be a way around the owner's own password.
 */
@Service
public class PasswordHelpService {

	static final int CODE_MINUTES = 30;
	static final int MAX_TRIES = 5;
	static final int LIST_DAYS = 3;
	static final String WRONG_CODE = "This code is wrong or too old. Check it, or ask the shop for a new one.";

	private static final Logger log = LoggerFactory.getLogger(PasswordHelpService.class);

	private final PasswordHelpRequestRepository requests;
	private final UserRepository users;
	private final JwtService jwt;
	private final PushService push;
	private final Clock clock;
	private final SecureRandom random = new SecureRandom();

	public PasswordHelpService(PasswordHelpRequestRepository requests, UserRepository users, JwtService jwt,
			PushService push, Clock clock) {
		this.requests = requests;
		this.users = users;
		this.jwt = jwt;
		this.push = push;
		this.clock = clock;
	}

	/** {@code newPhone} is the wished number; null = a forgotten password. */
	public record OpenRequest(Long id, String fullName, String phone, LocalDateTime requestedAt,
			LocalDateTime codeExpiresAt, String newPhone) {}

	/** The only time the code is readable: the app never stores or logs it. {@code phone} is where it must go. */
	public record NewCode(String fullName, String phone, String code, int validMinutes) {}

	/** A number that somebody asked for and has not confirmed yet. */
	public record WaitingNumber(String newPhone, LocalDateTime requestedAt, boolean codeMade) {}

	/** The person typed the code that the shop sent to this number, so the phone is theirs. */
	public record ProvenNumber(String phone, Long codeMadeBy, LocalDateTime provenAt) {}

	// ---------- the person who forgot the password ----------

	/** Silent for unknown numbers, so nobody can find out who has an account. */
	@Transactional
	public void ask(User user) {
		if (user == null || user.getRoles().contains(Role.OWNER)) {
			return;
		}
		putOnList(user, null, openPassword(user));
	}

	/** The owner gets one alert for a new request; asking again for the same thing does not ring again. */
	private void putOnList(User user, String newPhone, Optional<PasswordHelpRequest> earlier) {
		LocalDateTime now = LocalDateTime.now(clock);
		if (earlier.isPresent()) {
			PasswordHelpRequest open = earlier.get();
			if (isRecent(open) && Objects.equals(open.getNewPhone(), newPhone)) {
				return; // already on the owner's list
			}
			requests.close(open.getId(), now, PasswordHelpRequest.Outcome.REPLACED);
		}
		PasswordHelpRequest r = new PasswordHelpRequest();
		r.setUserId(user.getId());
		r.setNewPhone(newPhone);
		r.setRequestedAt(now);
		requests.save(r);
		push.codeNeeded(newPhone != null);
	}

	private Optional<PasswordHelpRequest> openPassword(User user) {
		return requests.findFirstByUserIdAndNewPhoneIsNullAndClosedAtIsNullOrderByIdDesc(user.getId());
	}

	private Optional<PasswordHelpRequest> openNumber(User user) {
		return requests.findFirstByUserIdAndNewPhoneIsNotNullAndClosedAtIsNullOrderByIdDesc(user.getId());
	}

	private boolean isRecent(PasswordHelpRequest r) {
		return r.getRequestedAt().isAfter(LocalDateTime.now(clock).minusDays(LIST_DAYS));
	}

	/** Checks the code and uses it up. Every wrong try counts, so the caller must not roll this back. */
	@Transactional(noRollbackFor = BadRequestException.class)
	public void useCode(User user, String code, Runnable beforeUse) {
		use(openPassword(user), code, PasswordHelpRequest.Outcome.PASSWORD_CHANGED, r -> {
			beforeUse.run();
			return null;
		});
	}

	private <T> T use(Optional<PasswordHelpRequest> open, String code, PasswordHelpRequest.Outcome outcome,
			Function<PasswordHelpRequest, T> beforeUse) {
		PasswordHelpRequest r = open
				.filter(x -> x.getCodeDigest() != null)
				.filter(x -> x.getCodeExpiresAt().isAfter(LocalDateTime.now(clock)))
				.orElseThrow(() -> new BadRequestException(WRONG_CODE));
		if (requests.countAttempt(r.getId(), MAX_TRIES) == 0) {
			throw new BadRequestException(WRONG_CODE);
		}
		boolean right = MessageDigest.isEqual(
				digest(r, code).getBytes(StandardCharsets.UTF_8),
				r.getCodeDigest().getBytes(StandardCharsets.UTF_8));
		if (!right) {
			throw new BadRequestException(WRONG_CODE);
		}
		T result = beforeUse.apply(r);
		if (requests.close(r.getId(), LocalDateTime.now(clock), outcome) == 0) {
			throw new BadRequestException(WRONG_CODE);
		}
		return result;
	}

	// ---------- the person who wants a new number ----------

	/** Asking again with another number replaces the first wish, and a code made for that one stops working. */
	@Transactional
	public void askForNumber(User user, String newPhone) {
		if (user.getRoles().contains(Role.OWNER)) {
			throw new BadRequestException("Owner accounts change their number without a code");
		}
		putOnList(user, newPhone, openNumber(user));
	}

	@Transactional(readOnly = true)
	public Optional<WaitingNumber> waitingNumber(User user) {
		return openNumber(user).filter(this::isRecent).map(r -> new WaitingNumber(r.getNewPhone(), r.getRequestedAt(),
				r.getCodeExpiresAt() != null && r.getCodeExpiresAt().isAfter(LocalDateTime.now(clock))));
	}

	/** Checks the code and uses it up; like {@link #useCode}, every wrong try counts. */
	@Transactional(noRollbackFor = BadRequestException.class)
	public ProvenNumber useNumberCode(User user, String code) {
		return use(openNumber(user), code, PasswordHelpRequest.Outcome.NUMBER_CHANGED, r -> {
			checkFree(r.getNewPhone());
			return new ProvenNumber(r.getNewPhone(), r.getCodeCreatedBy(), LocalDateTime.now(clock));
		});
	}

	/** The person changed their mind: the wish leaves the owner's list, and a code made for it stops working. */
	@Transactional
	public void withdrawNumber(User user) {
		openNumber(user).ifPresent(this::withdraw);
	}

	/** A closed account leaves no number behind. */
	@Transactional
	public void forget(User user) {
		openPassword(user).ifPresent(this::withdraw);
		openNumber(user).ifPresent(this::withdraw);
	}

	private void withdraw(PasswordHelpRequest r) {
		requests.close(r.getId(), LocalDateTime.now(clock), PasswordHelpRequest.Outcome.WITHDRAWN);
	}

	private void checkFree(String phone) {
		if (users.existsByPhone(phone)) {
			throw new DuplicateResourceException("Phone already registered");
		}
	}

	// ---------- the owner ----------

	@Transactional(readOnly = true)
	public List<OpenRequest> open() {
		List<PasswordHelpRequest> list = requests.findByClosedAtIsNullAndRequestedAtAfterOrderByRequestedAtAsc(
				LocalDateTime.now(clock).minusDays(LIST_DAYS));
		Map<Long, User> people = users.findAllById(list.stream().map(PasswordHelpRequest::getUserId).toList())
				.stream().collect(Collectors.toMap(User::getId, Function.identity()));
		// Two requests sent at the same moment can both be saved; only the newest one of a kind counts.
		Map<List<Object>, PasswordHelpRequest> newest = new LinkedHashMap<>();
		list.forEach(r -> newest.merge(List.of(r.getUserId(), r.getNewPhone() != null), r,
				(a, b) -> a.getId() > b.getId() ? a : b));
		return newest.values().stream()
				.filter(r -> people.containsKey(r.getUserId()) && people.get(r.getUserId()).isActive())
				.map(r -> {
					User u = people.get(r.getUserId());
					return new OpenRequest(r.getId(), u.getFullName(), u.getPhone(), r.getRequestedAt(),
							r.getCodeExpiresAt(), r.getNewPhone());
				})
				.toList();
	}

	/** Makes a fresh code; an earlier code for the same request stops working. */
	@Transactional
	public NewCode makeCode(Long id, String ownerPhone) {
		User owner = users.findByPhone(ownerPhone).orElseThrow(InvalidCredentialsException::new);
		PasswordHelpRequest r = findOpen(id);
		User user = users.findById(r.getUserId()).filter(User::isActive)
				.orElseThrow(() -> new ResourceNotFoundException("Account not found"));
		if (user.getRoles().contains(Role.OWNER)) {
			throw new BadRequestException("Codes cannot be made for an owner account");
		}
		if (r.getNewPhone() != null) {
			checkFree(r.getNewPhone());
		}
		String code = String.valueOf(100_000 + random.nextInt(900_000));
		r.setCodeDigest(digest(r, code));
		r.setCodeExpiresAt(LocalDateTime.now(clock).plusMinutes(CODE_MINUTES));
		r.setCodeCreatedBy(owner.getId());
		r.setAttempts(0);
		requests.save(r);
		log.info("One-time code ({}) made for user {} by user {}", r.getNewPhone() == null ? "password" : "new number",
				user.getId(), owner.getId());
		return new NewCode(user.getFullName(), r.getNewPhone() == null ? user.getPhone() : r.getNewPhone(), code,
				CODE_MINUTES);
	}

	@Transactional
	public void refuse(Long id) {
		requests.close(findOpen(id).getId(), LocalDateTime.now(clock), PasswordHelpRequest.Outcome.REFUSED);
	}

	private PasswordHelpRequest findOpen(Long id) {
		return requests.findById(id).filter(r -> r.getClosedAt() == null)
				.orElseThrow(() -> new ResourceNotFoundException("This request is already closed"));
	}

	/** The purpose is part of the digest: a code for a new number can never change a password, nor the other way round. */
	private String digest(PasswordHelpRequest r, String code) {
		return jwt.keyedDigest(r.getNewPhone() == null
				? "password-help:" + r.getId() + ":" + code
				: "new-number:" + r.getId() + ":" + r.getNewPhone() + ":" + code);
	}
}
