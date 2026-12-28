package com.tazatokri.auth;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;

import java.lang.reflect.Proxy;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

import com.tazatokri.auth.AccountSecurityService.ForgotPasswordRequest;
import com.tazatokri.auth.AccountSecurityService.ResetPasswordRequest;
import com.tazatokri.auth.PhoneCheckService.ConfirmPhoneRequest;
import com.tazatokri.common.BadRequestException;
import com.tazatokri.common.DuplicateResourceException;
import com.tazatokri.common.ResourceNotFoundException;
import com.tazatokri.push.PushService;
import com.tazatokri.user.Role;
import com.tazatokri.user.User;
import com.tazatokri.user.UserRepository;

/** Forgotten password with the owner's one-time code, and the free phone check. All people here are made up. */
class PasswordHelpTests {

	private static final String OWNER = "9000000001";
	private static final String STAFF = "9000000002";
	private static final String CUSTOMER = "9000000003";
	private static final String OTHER = "9000000004";
	private static final String STRANGER = "9000000099";
	private static final String NEW_NUMBER = "9000000050";

	private final PasswordEncoder encoder = new BCryptPasswordEncoder(4);
	private final JwtService jwt = new JwtService("test-jwt-secret-key-must-be-at-least-32-bytes-long!", 60);
	private final List<User> people = new ArrayList<>();
	private final List<PasswordHelpRequest> rows = new ArrayList<>();
	private Instant now = Instant.parse("2026-12-25T05:00:00Z");

	private final Clock clock = new Clock() {
		@Override public ZoneId getZone() { return ZoneId.of("Asia/Kolkata"); }
		@Override public Clock withZone(ZoneId zone) { return this; }
		@Override public Instant instant() { return now; }
	};

	private final PushService push = mock(PushService.class);
	private PasswordHelpService help;
	private AccountSecurityService accounts;
	private PhoneCheckService phones;

	@BeforeEach
	void setUp() {
		person(1, OWNER, Role.OWNER);
		person(2, STAFF, Role.STAFF);
		person(3, CUSTOMER, Role.CUSTOMER);
		person(4, OTHER, Role.CUSTOMER);
		help = new PasswordHelpService(requestRepo(), userRepo(), jwt, push, clock);
		accounts = new AccountSecurityService(userRepo(), encoder, jwt, false);
		accounts.setPasswordHelp(help);
		phones = new PhoneCheckService(userRepo(), jwt, clock);
	}

	// ---------- forgotten password ----------

	@Test
	void ownerCodeChangesThePasswordOnce() {
		var asked = accounts.forgotPassword(new ForgotPasswordRequest(CUSTOMER));
		assertTrue(asked.shopSendsCode());
		assertNull(asked.resetToken());
		assertNull(asked.devOtp());

		var open = help.open();
		assertEquals(1, open.size());
		assertNull(open.get(0).codeExpiresAt(), "no code until the owner makes one");
		var code = help.makeCode(open.get(0).id(), OWNER);
		assertEquals(CUSTOMER, code.phone());
		assertFalse(rows.get(0).getCodeDigest().contains(code.code()), "the code itself is never stored");

		accounts.resetPassword(new ResetPasswordRequest(CUSTOMER, code.code(), null, "NewPass123"));
		assertTrue(encoder.matches("NewPass123", byPhone(CUSTOMER).getPasswordHash()));
		assertTrue(help.open().isEmpty());

		assertWrongCode(CUSTOMER, code.code());
		assertTrue(encoder.matches("NewPass123", byPhone(CUSTOMER).getPasswordHash()));
	}

	@Test
	void unknownNumberAndOwnerLookTheSameButNeverReachTheList() {
		var known = accounts.forgotPassword(new ForgotPasswordRequest(CUSTOMER));
		assertEquals(known, accounts.forgotPassword(new ForgotPasswordRequest(STRANGER)));
		assertEquals(known, accounts.forgotPassword(new ForgotPasswordRequest(OWNER)));
		assertEquals(List.of(CUSTOMER), help.open().stream().map(PasswordHelpService.OpenRequest::phone).toList());
		assertWrongCode(STRANGER, "123456");
	}

	@Test
	void askingAgainDoesNotFillTheList() {
		for (int i = 0; i < 5; i++) accounts.forgotPassword(new ForgotPasswordRequest(CUSTOMER));
		assertEquals(1, help.open().size());
	}

	@Test
	void theOwnersPhoneRingsOnceForEveryRequest() {
		accounts.forgotPassword(new ForgotPasswordRequest(STRANGER));
		accounts.forgotPassword(new ForgotPasswordRequest(OWNER));
		verify(push, never()).codeNeeded(anyBoolean());

		for (int i = 0; i < 3; i++) accounts.forgotPassword(new ForgotPasswordRequest(CUSTOMER));
		verify(push).codeNeeded(false);

		askForNumber(CUSTOMER, NEW_NUMBER);
		askForNumber(CUSTOMER, NEW_NUMBER);
		verify(push).codeNeeded(true);
		askForNumber(CUSTOMER, "9000000051");
		verify(push, times(2)).codeNeeded(true);
	}

	@Test
	void fiveWrongTriesBlockEvenTheRightCode() {
		accounts.forgotPassword(new ForgotPasswordRequest(CUSTOMER));
		String code = help.makeCode(help.open().get(0).id(), OWNER).code();
		String wrong = code.equals("111111") ? "222222" : "111111";
		for (int i = 0; i < PasswordHelpService.MAX_TRIES; i++) assertWrongCode(CUSTOMER, wrong);
		assertWrongCode(CUSTOMER, code);

		String fresh = help.makeCode(help.open().get(0).id(), OWNER).code();
		accounts.resetPassword(new ResetPasswordRequest(CUSTOMER, fresh, "", "NewPass123"));
		assertTrue(encoder.matches("NewPass123", byPhone(CUSTOMER).getPasswordHash()));
	}

	@Test
	void codeStopsWorkingAfterItsTimeAndForOtherPeople() {
		accounts.forgotPassword(new ForgotPasswordRequest(CUSTOMER));
		accounts.forgotPassword(new ForgotPasswordRequest(OTHER));
		String code = help.makeCode(help.open().get(0).id(), OWNER).code();
		assertWrongCode(OTHER, code);
		now = now.plusSeconds(PasswordHelpService.CODE_MINUTES * 60L);
		assertWrongCode(CUSTOMER, code);
	}

	@Test
	void theOldPasswordIsRefusedAndTheCodeStaysUsable() {
		accounts.forgotPassword(new ForgotPasswordRequest(CUSTOMER));
		String code = help.makeCode(help.open().get(0).id(), OWNER).code();
		var same = assertThrows(BadRequestException.class,
				() -> accounts.resetPassword(new ResetPasswordRequest(CUSTOMER, code, null, "OldPass123")));
		assertTrue(same.getMessage().contains("different"));
		accounts.resetPassword(new ResetPasswordRequest(CUSTOMER, code, null, "NewPass123"));
	}

	@Test
	void refusedAndOldRequestsLeaveTheList() {
		accounts.forgotPassword(new ForgotPasswordRequest(CUSTOMER));
		Long id = help.open().get(0).id();
		String code = help.makeCode(id, OWNER).code();
		help.refuse(id);
		assertTrue(help.open().isEmpty());
		assertWrongCode(CUSTOMER, code);
		assertThrows(ResourceNotFoundException.class, () -> help.makeCode(id, OWNER));

		accounts.forgotPassword(new ForgotPasswordRequest(OTHER));
		now = now.plusSeconds((PasswordHelpService.LIST_DAYS * 24L + 1) * 3600);
		assertTrue(help.open().isEmpty());
		accounts.forgotPassword(new ForgotPasswordRequest(OTHER));
		assertEquals(1, help.open().size(), "a new request takes the place of the old one");
	}

	@Test
	void aCodeForAnEmailIsRefusedWhenItCannotBeSent() {
		assertThrows(BadRequestException.class, () -> accounts.requestEmailVerification(CUSTOMER,
				new AccountSecurityService.ChangeEmailRequest("asha@example.com", "OldPass123")));
	}

	// ---------- a new phone number ----------

	@Test
	void theShopsCodeGoesToTheNewNumberAndChangesItOnce() {
		var asked = askForNumber(CUSTOMER, NEW_NUMBER);
		assertTrue(asked.shopSendsCode());
		assertNull(asked.challengeToken());
		assertNull(asked.devOtp());
		assertFalse(accounts.waitingNumber(CUSTOMER).orElseThrow().codeMade());

		var open = help.open().get(0);
		assertEquals(CUSTOMER, open.phone());
		assertEquals(NEW_NUMBER, open.newPhone());
		var code = help.makeCode(open.id(), OWNER);
		assertEquals(NEW_NUMBER, code.phone(), "only a person who has the new phone may get the code");
		assertTrue(accounts.waitingNumber(CUSTOMER).orElseThrow().codeMade());
		assertEquals(CUSTOMER, byId(3).getPhone(), "nothing changes before the code is typed");

		var changed = confirmNumber(CUSTOMER, code.code());
		assertEquals(NEW_NUMBER, changed.user().getPhone());
		assertEquals(NEW_NUMBER, jwt.parseToken(changed.token()).getSubject(), "the person stays logged in");
		assertEquals(1L, byId(3).getPhoneCheckedBy());
		assertTrue(phones.mine(NEW_NUMBER).checked(), "the shop has just proved this number");
		assertTrue(help.open().isEmpty());
		assertTrue(accounts.waitingNumber(NEW_NUMBER).isEmpty());
		assertNull(rows.get(0).getNewPhone(), "a closed request keeps no number");

		assertThrows(BadRequestException.class, () -> confirmNumber(NEW_NUMBER, code.code()));
	}

	@Test
	void aCodeWorksOnlyForWhatItWasMadeFor() {
		accounts.forgotPassword(new ForgotPasswordRequest(CUSTOMER));
		askForNumber(CUSTOMER, NEW_NUMBER);
		assertEquals(2, help.open().size(), "both stay on the owner's list");
		var password = help.makeCode(openId(null), OWNER);
		var number = help.makeCode(openId(NEW_NUMBER), OWNER);
		assertEquals(CUSTOMER, password.phone(), "a password code never goes to a number that is not proved");

		if (!password.code().equals(number.code())) {
			assertWrongCode(CUSTOMER, number.code());
			assertWrongNumberCode(CUSTOMER, password.code());
		}
		assertEquals(NEW_NUMBER, confirmNumber(CUSTOMER, number.code()).user().getPhone());
		assertEquals(1, help.open().size());
		assertWrongCode(CUSTOMER, password.code());
	}

	@Test
	void anotherWishReplacesTheFirstAndItsCodeStopsWorking() {
		askForNumber(CUSTOMER, NEW_NUMBER);
		String first = help.makeCode(openId(NEW_NUMBER), OWNER).code();
		askForNumber(CUSTOMER, NEW_NUMBER);
		assertEquals(1, rows.size(), "the same wish again keeps its place and its code");

		askForNumber(CUSTOMER, "9000000051");
		assertEquals(List.of("9000000051"), help.open().stream().map(PasswordHelpService.OpenRequest::newPhone).toList());
		assertWrongNumberCode(CUSTOMER, first);
		assertEquals(CUSTOMER, byId(3).getPhone());

		accounts.withdrawNumber(CUSTOMER);
		assertTrue(help.open().isEmpty());
		assertTrue(accounts.waitingNumber(CUSTOMER).isEmpty());
	}

	@Test
	void triesAndTimeAreLimitedForANumberToo() {
		askForNumber(CUSTOMER, NEW_NUMBER);
		String code = help.makeCode(openId(NEW_NUMBER), OWNER).code();
		String wrong = code.equals("111111") ? "222222" : "111111";
		assertWrongNumberCode(OTHER, code);
		for (int i = 0; i < PasswordHelpService.MAX_TRIES; i++) assertWrongNumberCode(CUSTOMER, wrong);
		assertWrongNumberCode(CUSTOMER, code);

		String late = help.makeCode(openId(NEW_NUMBER), OWNER).code();
		now = now.plusSeconds(PasswordHelpService.CODE_MINUTES * 60L);
		assertWrongNumberCode(CUSTOMER, late);
		now = now.plusSeconds((PasswordHelpService.LIST_DAYS * 24L + 1) * 3600);
		assertTrue(accounts.waitingNumber(CUSTOMER).isEmpty(), "after three days the person asks again");
	}

	@Test
	void aNumberThatSomebodyElseTookMeanwhileIsRefused() {
		askForNumber(CUSTOMER, NEW_NUMBER);
		String code = help.makeCode(openId(NEW_NUMBER), OWNER).code();
		byId(4).setPhone(NEW_NUMBER);
		assertThrows(DuplicateResourceException.class, () -> confirmNumber(CUSTOMER, code));
		assertThrows(DuplicateResourceException.class, () -> help.makeCode(openId(NEW_NUMBER), OWNER));
		assertEquals(CUSTOMER, byId(3).getPhone());
	}

	@Test
	void onlyThePersonWithThePasswordCanAskForANewNumber() {
		assertThrows(BadRequestException.class, () -> accounts.requestPhoneVerification(CUSTOMER,
				new AccountSecurityService.ChangePhoneRequest(NEW_NUMBER, "WrongPass1")));
		assertThrows(BadRequestException.class, () -> askForNumber(CUSTOMER, CUSTOMER));
		assertThrows(DuplicateResourceException.class, () -> askForNumber(CUSTOMER, OTHER));
		assertThrows(BadRequestException.class, () -> askForNumber(OWNER, NEW_NUMBER));
		assertTrue(rows.isEmpty());
	}

	@Test
	void aDeletedAccountLeavesNoRequestAndNoNumberBehind() {
		accounts.forgotPassword(new ForgotPasswordRequest(CUSTOMER));
		askForNumber(CUSTOMER, NEW_NUMBER);
		accounts.deleteAccount(CUSTOMER, new AccountSecurityService.DeleteAccountRequest("OldPass123", "DELETE"));
		assertTrue(rows.stream().allMatch(r -> r.getClosedAt() != null && r.getNewPhone() == null));
		assertTrue(help.open().isEmpty());
	}

	// ---------- phone check ----------

	@Test
	void phoneIsCheckedOnlyWhenNumberAndCodeBelongTogether() {
		String code = phones.mine(CUSTOMER).code();
		assertNotEquals(code, phones.mine(OTHER).code());

		// Someone signed up with another person's number and writes from their own phone.
		assertThrows(BadRequestException.class, () -> phones.confirm(new ConfirmPhoneRequest(STRANGER, code), STAFF));
		assertThrows(BadRequestException.class, () -> phones.confirm(new ConfirmPhoneRequest(OTHER, code), STAFF));
		assertNull(byPhone(CUSTOMER).getPhoneCheckedAt());

		assertEquals(CUSTOMER, phones.confirm(new ConfirmPhoneRequest(CUSTOMER, code), STAFF).phone());
		assertEquals(2L, byPhone(CUSTOMER).getPhoneCheckedBy());
		assertTrue(phones.mine(CUSTOMER).checked());
		assertNull(phones.mine(CUSTOMER).code());
	}

	@Test
	void aNewNumberMustBeCheckedAgain() {
		User u = byPhone(CUSTOMER);
		u.setPhoneCheckedAt(LocalDateTime.now(clock));
		u.setPhone(CUSTOMER);
		assertTrue(phones.mine(CUSTOMER).checked(), "saving the same number changes nothing");
		u.setPhone("9000000050");
		assertFalse(phones.mine("9000000050").checked());
	}

	// ---------- helpers ----------

	private void assertWrongCode(String phone, String code) {
		var e = assertThrows(BadRequestException.class,
				() -> accounts.resetPassword(new ResetPasswordRequest(phone, code, null, "Another123")));
		assertEquals(PasswordHelpService.WRONG_CODE, e.getMessage());
	}

	private AccountSecurityService.VerificationChallengeResponse askForNumber(String phone, String newPhone) {
		return accounts.requestPhoneVerification(phone,
				new AccountSecurityService.ChangePhoneRequest(newPhone, "OldPass123"));
	}

	private AccountSecurityService.PhoneUpdateResponse confirmNumber(String phone, String code) {
		return accounts.confirmPhoneChange(phone,
				new AccountSecurityService.ConfirmPhoneChangeRequest(NEW_NUMBER, code, null));
	}

	private void assertWrongNumberCode(String phone, String code) {
		var e = assertThrows(BadRequestException.class, () -> confirmNumber(phone, code));
		assertEquals(PasswordHelpService.WRONG_CODE, e.getMessage());
	}

	private Long openId(String newPhone) {
		return help.open().stream().filter(r -> Objects.equals(r.newPhone(), newPhone)).findFirst().orElseThrow().id();
	}

	private User byId(long id) {
		return people.stream().filter(u -> u.getId() == id).findFirst().orElseThrow();
	}

	private User byPhone(String phone) {
		return people.stream().filter(u -> u.getPhone().equals(phone)).findFirst().orElseThrow();
	}

	private void person(long id, String phone, Role role) {
		User u = new User();
		u.setId(id);
		u.setFullName("Person " + id);
		u.setPhone(phone);
		u.setPasswordHash(encoder.encode("OldPass123"));
		u.setRoles(new HashSet<>(Set.of(role)));
		people.add(u);
	}

	private UserRepository userRepo() {
		return (UserRepository) Proxy.newProxyInstance(getClass().getClassLoader(),
				new Class<?>[] { UserRepository.class }, (proxy, m, a) -> switch (m.getName()) {
					case "findByPhone" -> people.stream().filter(u -> u.getPhone().equals(a[0])).findFirst();
					case "findById" -> people.stream().filter(u -> u.getId().equals(a[0])).findFirst();
					case "findAllById" -> people.stream().filter(u -> {
						for (Object id : (Iterable<?>) a[0]) if (u.getId().equals(id)) return true;
						return false;
					}).toList();
					case "existsByPhone" -> people.stream().anyMatch(u -> u.getPhone().equals(a[0]));
					case "existsByEmailIgnoreCase" -> false;
					case "save" -> a[0];
					default -> throw new UnsupportedOperationException(m.getName());
				});
	}

	private PasswordHelpRequestRepository requestRepo() {
		return (PasswordHelpRequestRepository) Proxy.newProxyInstance(getClass().getClassLoader(),
				new Class<?>[] { PasswordHelpRequestRepository.class }, (proxy, m, a) -> switch (m.getName()) {
					case "save" -> {
						PasswordHelpRequest r = (PasswordHelpRequest) a[0];
						if (r.getId() == null) {
							r.setId(rows.size() + 1L);
							rows.add(r);
						}
						yield r;
					}
					case "findById" -> rows.stream().filter(r -> r.getId().equals(a[0])).findFirst();
					case "findByClosedAtIsNullAndRequestedAtAfterOrderByRequestedAtAsc" -> rows.stream()
							.filter(r -> r.getClosedAt() == null && r.getRequestedAt().isAfter((LocalDateTime) a[0]))
							.toList();
					case "findFirstByUserIdAndNewPhoneIsNullAndClosedAtIsNullOrderByIdDesc" ->
						newestOpen((Long) a[0], false);
					case "findFirstByUserIdAndNewPhoneIsNotNullAndClosedAtIsNullOrderByIdDesc" ->
						newestOpen((Long) a[0], true);
					case "countAttempt" -> {
						PasswordHelpRequest r = rows.get(((Long) a[0]).intValue() - 1);
						if (r.getClosedAt() != null || r.getAttempts() >= (int) a[1]) yield 0;
						r.setAttempts(r.getAttempts() + 1);
						yield 1;
					}
					case "close" -> {
						PasswordHelpRequest r = rows.get(((Long) a[0]).intValue() - 1);
						if (r.getClosedAt() != null) yield 0;
						r.setClosedAt((LocalDateTime) a[1]);
						r.setOutcome((PasswordHelpRequest.Outcome) a[2]);
						r.setCodeDigest(null);
						r.setNewPhone(null);
						yield 1;
					}
					default -> throw new UnsupportedOperationException(m.getName());
				});
	}

	private Optional<PasswordHelpRequest> newestOpen(Long userId, boolean number) {
		Collection<PasswordHelpRequest> all = rows;
		return all.stream().filter(r -> r.getUserId().equals(userId) && r.getClosedAt() == null
						&& (r.getNewPhone() != null) == number)
				.max(Comparator.comparing(PasswordHelpRequest::getId));
	}
}
