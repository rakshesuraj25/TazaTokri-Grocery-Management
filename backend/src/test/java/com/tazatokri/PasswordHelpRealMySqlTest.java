package com.tazatokri;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.HashSet;
import java.util.Set;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;

import com.tazatokri.auth.AccountSecurityService;
import com.tazatokri.auth.AccountSecurityService.ForgotPasswordRequest;
import com.tazatokri.auth.AccountSecurityService.ResetPasswordRequest;
import com.tazatokri.auth.JwtService;
import com.tazatokri.auth.PasswordHelpService;
import com.tazatokri.auth.PhoneCheckService;
import com.tazatokri.common.BadRequestException;
import com.tazatokri.user.PhoneCheckLookup;
import com.tazatokri.user.Role;
import com.tazatokri.user.User;
import com.tazatokri.user.UserRepository;

/**
 * Password help and phone checks on a real MySQL database (provided by CI, never the live one):
 * wrong tries must stay counted although the request fails, and only the right people may open the lists.
 */
class PasswordHelpRealMySqlTest {

	private static final String OWNER = "9999999999";
	private static final String STAFF = "9000000071";
	private static final String CUSTOMER = "9000000072";

	private static ConfigurableApplicationContext app;

	@BeforeAll
	static void start() {
		app = new SpringApplicationBuilder(TazatokriBackendApplication.class).run(
				"--spring.datasource.url=jdbc:mysql://localhost:3307/tazatokri_phase6a3_test?createDatabaseIfNotExist=true&useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=Asia/Kolkata",
				"--spring.datasource.username=tazatokri_test",
				"--spring.datasource.password=tazatokri_test_pass",
				"--spring.flyway.enabled=true",
				"--spring.flyway.user=tazatokri_test",
				"--spring.flyway.password=tazatokri_test_pass",
				"--spring.flyway.baseline-on-migrate=false",
				"--spring.jpa.hibernate.ddl-auto=validate",
				"--server.port=0",
				"--app.auth.expose-dev-otp=false",
				"--app.storage.local-dir=${java.io.tmpdir}/tazatokri-password-help-test",
				"--app.jwt.secret=test-isolated-jwt-secret-for-tests-only-must-be-32bytes-long",
				"--app.jwt.expiration-minutes=60",
				"--app.bootstrap.owner-password=TestOwner@123");
		cleanUp();
		person(STAFF, Role.STAFF);
		person(CUSTOMER, Role.CUSTOMER);
	}

	@AfterAll
	static void stop() {
		if (app != null && app.isActive()) {
			cleanUp();
			app.close();
		}
	}

	private static void cleanUp() {
		JdbcTemplate db = app.getBean(JdbcTemplate.class);
		String ids = "(SELECT id FROM users WHERE phone IN ('" + STAFF + "','" + CUSTOMER + "'))";
		db.update("DELETE FROM password_help_requests WHERE user_id IN " + ids);
		db.update("DELETE FROM user_roles WHERE user_id IN " + ids);
		db.update("DELETE FROM users WHERE phone IN (?, ?)", STAFF, CUSTOMER);
	}

	private static void person(String phone, Role role) {
		User u = new User();
		u.setFullName("Made Up");
		u.setPhone(phone);
		u.setPasswordHash(app.getBean(PasswordEncoder.class).encode("OldPass123"));
		u.setRoles(new HashSet<>(Set.of(role)));
		app.getBean(UserRepository.class).save(u);
	}

	@Test
	void wrongTriesStayCountedAndTheOwnerCodeWorksOnce() {
		AccountSecurityService accounts = app.getBean(AccountSecurityService.class);
		PasswordHelpService help = app.getBean(PasswordHelpService.class);

		assertTrue(accounts.forgotPassword(new ForgotPasswordRequest(CUSTOMER)).shopSendsCode());
		Long id = help.open().stream().filter(r -> r.phone().equals(CUSTOMER)).findFirst().orElseThrow().id();
		String code = help.makeCode(id, OWNER).code();
		String wrong = code.equals("111111") ? "222222" : "111111";

		for (int i = 0; i < 5; i++) {
			assertThrows(BadRequestException.class, () -> reset(wrong, "NewPass123"));
		}
		assertEquals(5, app.getBean(JdbcTemplate.class).queryForObject(
				"SELECT attempts FROM password_help_requests WHERE id = ?", Integer.class, id));
		assertThrows(BadRequestException.class, () -> reset(code, "NewPass123"), "five tries are used up");

		String fresh = help.makeCode(id, OWNER).code();
		reset(fresh, "NewPass123");
		assertThrows(BadRequestException.class, () -> reset(fresh, "Another123"));
		User after = app.getBean(UserRepository.class).findByPhone(CUSTOMER).orElseThrow();
		assertTrue(app.getBean(PasswordEncoder.class).matches("NewPass123", after.getPasswordHash()));
		assertTrue(help.open().stream().noneMatch(r -> r.phone().equals(CUSTOMER)));
	}

	@Test
	void aNewNumberNeedsTheCodeThatWentThere() {
		String phone = "9000000073";
		String newPhone = "9000000074";
		person(phone, Role.CUSTOMER);
		Long userId = app.getBean(UserRepository.class).findByPhone(phone).orElseThrow().getId();
		AccountSecurityService accounts = app.getBean(AccountSecurityService.class);
		PasswordHelpService help = app.getBean(PasswordHelpService.class);
		JdbcTemplate db = app.getBean(JdbcTemplate.class);
		try {
			assertTrue(accounts.requestPhoneVerification(phone,
					new AccountSecurityService.ChangePhoneRequest(newPhone, "OldPass123")).shopSendsCode());
			Long id = help.open().stream().filter(r -> newPhone.equals(r.newPhone())).findFirst().orElseThrow().id();
			String code = help.makeCode(id, OWNER).code();
			String wrong = code.equals("111111") ? "222222" : "111111";
			assertThrows(BadRequestException.class, () -> confirmNumber(phone, newPhone, wrong));
			assertThrows(BadRequestException.class, () -> reset(phone, code, "NewPass123"), "not a password code");
			assertEquals(1, db.queryForObject("SELECT attempts FROM password_help_requests WHERE id = ?",
					Integer.class, id), "the wrong try is counted although the request failed");

			String token = confirmNumber(phone, newPhone, code).token();
			assertEquals(newPhone, app.getBean(JwtService.class).parseToken(token).getSubject());
			assertEquals(newPhone, db.queryForObject("SELECT phone FROM users WHERE id = ? AND phone_checked_at IS NOT NULL",
					String.class, userId));
			assertEquals("NUMBER_CHANGED", db.queryForObject("SELECT outcome FROM password_help_requests WHERE id = ? "
					+ "AND new_phone IS NULL AND code_digest IS NULL", String.class, id));
			assertThrows(BadRequestException.class, () -> confirmNumber(newPhone, newPhone, code), "used up");
		} finally {
			db.update("DELETE FROM password_help_requests WHERE user_id = ?", userId);
			db.update("DELETE FROM user_roles WHERE user_id = ?", userId);
			db.update("DELETE FROM users WHERE id = ?", userId);
		}
	}

	private static AccountSecurityService.PhoneUpdateResponse confirmNumber(String phone, String newPhone, String code) {
		return app.getBean(AccountSecurityService.class).confirmPhoneChange(phone,
				new AccountSecurityService.ConfirmPhoneChangeRequest(newPhone, code, null));
	}

	private static void reset(String code, String password) {
		reset(CUSTOMER, code, password);
	}

	private static void reset(String phone, String code, String password) {
		app.getBean(AccountSecurityService.class)
				.resetPassword(new ResetPasswordRequest(phone, code, null, password));
	}

	@Test
	void checkedPhoneIsStoredAndFound() {
		PhoneCheckService phones = app.getBean(PhoneCheckService.class);
		UserRepository users = app.getBean(UserRepository.class);
		Long id = users.findByPhone(STAFF).orElseThrow().getId();
		assertTrue(app.getBean(PhoneCheckLookup.class).checkedAmong(Set.of(id)).isEmpty());
		phones.confirm(new PhoneCheckService.ConfirmPhoneRequest(STAFF, phones.mine(STAFF).code()), OWNER);
		assertEquals(Set.of(id), app.getBean(PhoneCheckLookup.class).checkedAmong(Set.of(id)));
	}

	@Test
	void onlyTheRightPeopleGetIn() throws Exception {
		assertEquals(200, get("/api/owner/password-help", OWNER));
		assertEquals(403, get("/api/owner/password-help", STAFF));
		assertEquals(401, get("/api/owner/password-help", null));
		assertEquals(200, get("/api/account/phone-check", CUSTOMER));
		assertEquals(200, get("/api/public/shop-contact", null));
		assertEquals(403, post("/api/staff/phone-checks", CUSTOMER, "{\"phone\":\"9000000072\",\"code\":\"123456\"}"));
		assertEquals(204, post("/api/client-errors", null, "{\"category\":\"PAGE_CRASH\",\"message\":\"boom\"}"));
		assertEquals(400, post("/api/client-errors", null, "{\"category\":\"<b>\",\"message\":\"boom\"}"));
	}

	private static int get(String path, String phone) throws Exception {
		return send(HttpRequest.newBuilder().GET(), path, phone);
	}

	private static int post(String path, String phone, String body) throws Exception {
		return send(HttpRequest.newBuilder().header("Content-Type", "application/json")
				.POST(HttpRequest.BodyPublishers.ofString(body)), path, phone);
	}

	private static int send(HttpRequest.Builder request, String path, String phone) throws Exception {
		if (phone != null) {
			User u = app.getBean(UserRepository.class).findByPhone(phone).orElseThrow();
			request.header("Authorization", "Bearer " + app.getBean(JwtService.class).generateToken(u));
		}
		String port = app.getEnvironment().getProperty("local.server.port");
		try (HttpClient http = HttpClient.newHttpClient()) {
			return http.send(request.uri(URI.create("http://localhost:" + port + path)).build(),
					HttpResponse.BodyHandlers.discarding()).statusCode();
		}
	}
}
