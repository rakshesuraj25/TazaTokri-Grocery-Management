package com.tazatokri.auth;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.tazatokri.common.BadRequestException;
import com.tazatokri.common.InvalidCredentialsException;
import com.tazatokri.common.ResourceNotFoundException;
import com.tazatokri.user.Role;
import com.tazatokri.user.User;
import com.tazatokri.user.UserRepository;

/**
 * Password reset without paid messages: the owner makes a one-time code and sends it from the shop's own
 * WhatsApp to the number on the account. The code works once, for a short time, with a few tries.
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
	private final Clock clock;
	private final SecureRandom random = new SecureRandom();

	public PasswordHelpService(PasswordHelpRequestRepository requests, UserRepository users, JwtService jwt,
			Clock clock) {
		this.requests = requests;
		this.users = users;
		this.jwt = jwt;
		this.clock = clock;
	}

	public record OpenRequest(Long id, String fullName, String phone, LocalDateTime requestedAt,
			LocalDateTime codeExpiresAt) {}

	/** The only time the code is readable: the app never stores or logs it. */
	public record NewCode(String fullName, String phone, String code, int validMinutes) {}

	// ---------- the person who forgot the password ----------

	/** Silent for unknown numbers, so nobody can find out who has an account. */
	@Transactional
	public void ask(User user) {
		if (user == null || user.getRoles().contains(Role.OWNER)) {
			return;
		}
		LocalDateTime now = LocalDateTime.now(clock);
		PasswordHelpRequest open = requests.findFirstByUserIdAndClosedAtIsNullOrderByIdDesc(user.getId()).orElse(null);
		if (open != null) {
			if (open.getRequestedAt().isAfter(now.minusDays(LIST_DAYS))) {
				return; // already on the owner's list
			}
			requests.close(open.getId(), now, PasswordHelpRequest.Outcome.REPLACED);
		}
		PasswordHelpRequest r = new PasswordHelpRequest();
		r.setUserId(user.getId());
		r.setRequestedAt(now);
		requests.save(r);
	}

	/** Checks the code and uses it up. Every wrong try counts, so the caller must not roll this back. */
	@Transactional(noRollbackFor = BadRequestException.class)
	public void useCode(User user, String code, Runnable beforeUse) {
		PasswordHelpRequest r = requests.findFirstByUserIdAndClosedAtIsNullOrderByIdDesc(user.getId())
				.filter(x -> x.getCodeDigest() != null)
				.filter(x -> x.getCodeExpiresAt().isAfter(LocalDateTime.now(clock)))
				.orElseThrow(() -> new BadRequestException(WRONG_CODE));
		if (requests.countAttempt(r.getId(), MAX_TRIES) == 0) {
			throw new BadRequestException(WRONG_CODE);
		}
		boolean right = MessageDigest.isEqual(
				digest(r.getId(), code).getBytes(StandardCharsets.UTF_8),
				r.getCodeDigest().getBytes(StandardCharsets.UTF_8));
		if (!right) {
			throw new BadRequestException(WRONG_CODE);
		}
		beforeUse.run();
		if (requests.close(r.getId(), LocalDateTime.now(clock), PasswordHelpRequest.Outcome.PASSWORD_CHANGED) == 0) {
			throw new BadRequestException(WRONG_CODE);
		}
	}

	// ---------- the owner ----------

	@Transactional(readOnly = true)
	public List<OpenRequest> open() {
		List<PasswordHelpRequest> list = requests.findByClosedAtIsNullAndRequestedAtAfterOrderByRequestedAtAsc(
				LocalDateTime.now(clock).minusDays(LIST_DAYS));
		Map<Long, User> people = users.findAllById(list.stream().map(PasswordHelpRequest::getUserId).toList())
				.stream().collect(Collectors.toMap(User::getId, Function.identity()));
		// Two requests sent at the same moment can both be saved; only the newest one counts.
		Map<Long, PasswordHelpRequest> newest = new LinkedHashMap<>();
		list.forEach(r -> newest.merge(r.getUserId(), r, (a, b) -> a.getId() > b.getId() ? a : b));
		return newest.values().stream()
				.filter(r -> people.containsKey(r.getUserId()) && people.get(r.getUserId()).isActive())
				.map(r -> {
					User u = people.get(r.getUserId());
					return new OpenRequest(r.getId(), u.getFullName(), u.getPhone(), r.getRequestedAt(),
							r.getCodeExpiresAt());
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
		String code = String.valueOf(100_000 + random.nextInt(900_000));
		r.setCodeDigest(digest(r.getId(), code));
		r.setCodeExpiresAt(LocalDateTime.now(clock).plusMinutes(CODE_MINUTES));
		r.setCodeCreatedBy(owner.getId());
		r.setAttempts(0);
		requests.save(r);
		log.info("Password code made for user {} by user {}", user.getId(), owner.getId());
		return new NewCode(user.getFullName(), user.getPhone(), code, CODE_MINUTES);
	}

	@Transactional
	public void refuse(Long id) {
		requests.close(findOpen(id).getId(), LocalDateTime.now(clock), PasswordHelpRequest.Outcome.REFUSED);
	}

	private PasswordHelpRequest findOpen(Long id) {
		return requests.findById(id).filter(r -> r.getClosedAt() == null)
				.orElseThrow(() -> new ResourceNotFoundException("This request is already closed"));
	}

	private String digest(Long requestId, String code) {
		return jwt.keyedDigest("password-help:" + requestId + ":" + code);
	}
}
