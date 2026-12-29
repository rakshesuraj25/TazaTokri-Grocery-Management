package com.tazatokri;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.jdbc.core.JdbcTemplate;

import com.tazatokri.auth.AuthService;
import com.tazatokri.auth.LoginRequest;
import com.tazatokri.common.BadRequestException;
import com.tazatokri.common.InvalidCredentialsException;
import com.tazatokri.common.ResourceNotFoundException;
import com.tazatokri.delivery.RiderOperationsService;
import com.tazatokri.order.CustomerOrderRepository;
import com.tazatokri.order.OrderStatus;
import com.tazatokri.purchase.PurchaseItemRepository;
import com.tazatokri.push.PushService;
import com.tazatokri.push.PushSubscriptionRepository;
import com.tazatokri.report.WaitingWorkService;
import com.tazatokri.user.RegisterRequest;
import com.tazatokri.user.Role;
import com.tazatokri.user.TeamService;
import com.tazatokri.user.UserRepository;
import com.tazatokri.user.UserService;

/** Phase 9 on a real MySQL database (provided by CI, never the live one). No alert leaves the computer. */
class MoreCustomersRealMySqlTest {

	private static final String OWNER = "9999999999";
	private static final String CUSTOMER = "9000000091";
	private static final String ENDPOINT = "https://fcm.googleapis.com/fcm/send/test-only-";
	/** The phone's keys of the example in RFC 8291. */
	private static final String KEY = "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4";
	private static final String SECRET = "BTBZMqHH6r4Tts7J_aSIgg";

	private static ConfigurableApplicationContext app;
	private static JdbcTemplate jdbc;
	private static long customer;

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
				"--app.storage.local-dir=${java.io.tmpdir}/tazatokri-more-customers-test",
				"--app.jwt.secret=test-isolated-jwt-secret-for-tests-only-must-be-32bytes-long",
				"--app.jwt.expiration-minutes=60",
				"--app.bootstrap.owner-password=TestOwner@123");
		jdbc = app.getBean(JdbcTemplate.class);
		jdbc.update("insert ignore into users (full_name, phone, password_hash, active, created_at) "
				+ "values ('Test Buyer', ?, 'x', 1, now(6))", CUSTOMER);
		customer = jdbc.queryForObject("select id from users where phone = ?", Long.class, CUSTOMER);
	}

	@AfterAll
	static void stop() {
		if (app != null) {
			app.getBean(PushSubscriptionRepository.class).deleteAll();
			app.close();
		}
	}

	@Test
	void keysAreMadeOnceAndEachPersonGetsOnlyTheirAlerts() {
		PushService push = app.getBean(PushService.class);
		PushSubscriptionRepository saved = app.getBean(PushSubscriptionRepository.class);
		String key = push.publicKey();
		assertEquals(key, push.publicKey(), "a new key would break every phone that is switched on");

		push.subscribe(OWNER, ENDPOINT + "owner", KEY, SECRET, "mr", true);
		push.subscribe(CUSTOMER, ENDPOINT + "buyer", KEY, SECRET, "en", false);
		push.subscribe(CUSTOMER, ENDPOINT + "buyer", KEY, SECRET, "hi", false);
		assertEquals(1, saved.findForShop(Set.of(Role.OWNER, Role.STAFF)).size());
		assertEquals(List.of("hi"), saved.findForCustomer(customer).stream().map(s -> s.getLanguage()).toList());

		// the same phone, now used by the customer: the owner's alerts stop on it
		push.subscribe(CUSTOMER, ENDPOINT + "owner", KEY, SECRET, "en", false);
		assertEquals(0, saved.findForShop(Set.of(Role.OWNER, Role.STAFF)).size());
		push.unsubscribe(OWNER, ENDPOINT + "owner");
		assertEquals(2, saved.findForCustomer(customer).size(), "nobody can switch off somebody else's phone");
		push.unsubscribe(CUSTOMER, ENDPOINT + "owner");
		assertEquals(1, saved.findForCustomer(customer).size());

		for (int i = 0; i < 7; i++) push.subscribe(CUSTOMER, ENDPOINT + "many" + i, KEY, SECRET, "en", false);
		assertEquals(5, saved.findForCustomer(customer).size());
	}

	@Test
	void theNewQuestionsWorkOnTheRealDatabase() {
		CustomerOrderRepository orders = app.getBean(CustomerOrderRepository.class);
		assertFalse(orders.existsByCustomerIdAndStatus(customer, OrderStatus.DELIVERED));
		BigDecimal open = orders.openCashTotal(customer);
		assertTrue(open == null || open.signum() >= 0);
		app.getBean(PurchaseItemRepository.class).findVegetableIdsBoughtOn(LocalDate.now());
		assertEquals(0, new BigDecimal("0").compareTo(jdbc.queryForObject(
				"select column_default from information_schema.columns where table_schema = database() "
						+ "and table_name = 'shop_rules' and column_name = 'first_cash_limit'", BigDecimal.class)));
	}

	@Test
	void countsTheWorkThatWaitsAndListsWhatTheRiderFinished() {
		WaitingWorkService waiting = app.getBean(WaitingWorkService.class);
		var before = waiting.now(true);
		// The shop's clock: the test database's own clock runs on UTC.
		LocalDateTime now = LocalDateTime.now(app.getBean(Clock.class));
		LocalDate today = now.toLocalDate();
		order("PLACED", today);
		order("CONFIRMED", today);
		order("PLACED", today.plusDays(1)); // placed at night, for tomorrow morning
		order("PLACED", today.plusDays(2)); // later work
		order("CANCELLED", today);
		order("PACKED", today);
		long packed = order("PACKED", today);
		String rider = "9000000092";
		jdbc.update("insert ignore into users (full_name, phone, password_hash, active, created_at) "
				+ "values ('Test Rider', ?, 'x', 1, now(6))", rider);
		long riderId = jdbc.queryForObject("select id from users where phone = ?", Long.class, rider);
		jdbc.update("insert into delivery_attempts (assigned_at, assigned_by, delivery_user_id, order_id, status) "
				+ "values (now(6), 1, ?, ?, 'ASSIGNED')", riderId, packed);

		var after = waiting.now(true);
		assertEquals(before.orders() + 3, after.orders());
		assertEquals(before.riders() + 1, after.riders());
		assertEquals(before.complaints(), after.complaints());
		assertEquals(0, waiting.now(false).help(), "staff cannot help with passwords");

		jdbc.update("update delivery_attempts set status = 'DELIVERED', finished_at = ? where order_id = ?", now, packed);
		jdbc.update("insert into payments (amount, collected_by, created_at, kind, method, order_id, status) "
				+ "values (125.50, ?, ?, 'COLLECTION', 'CASH', ?, 'SUCCESS')", riderId, now, packed);
		var day = app.getBean(RiderOperationsService.class).myDay(rider);
		assertEquals(1, day.deliveredToday());
		assertEquals(new BigDecimal("125.50"), day.cashCollectedToday());
		assertEquals(packed, day.finished().getFirst().orderId());
		assertEquals(new BigDecimal("125.50"), day.finished().getFirst().cash());
	}

	@Test
	void theOwnerSeesTheTeamAndStopsALoginAtOnce() {
		TeamService team = app.getBean(TeamService.class);
		AuthService auth = app.getBean(AuthService.class);
		UserRepository users = app.getBean(UserRepository.class);
		RegisterRequest request = new RegisterRequest();
		request.setFullName("Test Worker");
		request.setPhone("9000000093");
		request.setPassword("Worker@123");
		request.setRoles(Set.of(Role.STAFF, Role.DELIVERY));
		long id = app.getBean(UserService.class).register(request).getId();
		LoginRequest login = new LoginRequest();
		login.setPhone("9000000093");
		login.setPassword("Worker@123");
		auth.login(login);

		assertTrue(team.team().stream().anyMatch(p -> p.phone().equals(OWNER)));
		assertTrue(team.team().stream().anyMatch(p -> p.id() == id && p.active()));
		assertTrue(team.team().stream().noneMatch(p -> p.phone().equals(CUSTOMER)), "customers are not the team");

		assertFalse(team.switchLogin(id, false).active());
		assertThrows(InvalidCredentialsException.class, () -> auth.login(login));
		assertTrue(users.findAuthRowsById(id).isEmpty(), "a login that is open stops too");
		assertTrue(team.team().stream().anyMatch(p -> p.id() == id && !p.active()), "still on the owner's list");
		team.switchLogin(id, true);
		auth.login(login);

		long order = order("DELIVERED", LocalDate.now());
		jdbc.update("insert into payments (amount, collected_by, created_at, kind, method, order_id, status) "
				+ "values (80, ?, now(6), 'COLLECTION', 'CASH', ?, 'SUCCESS')", id, order);
		var onlyStaff = new TeamService.ChangeWorkerRequest("  New   Name ", Set.of(Role.STAFF));
		assertThrows(BadRequestException.class, () -> team.change(id, onlyStaff), "the rider still has cash");
		jdbc.update("update payments set settled_at = now(6) where order_id = ?", order);
		var changed = team.change(id, onlyStaff);
		assertEquals("New Name", changed.fullName());
		assertEquals(Set.of(Role.STAFF), changed.roles());

		assertThrows(BadRequestException.class,
				() -> team.change(id, new TeamService.ChangeWorkerRequest("New Name", Set.of(Role.OWNER))));
		long owner = users.findByPhone(OWNER).orElseThrow().getId();
		assertThrows(ResourceNotFoundException.class, () -> team.switchLogin(owner, false));
		assertThrows(ResourceNotFoundException.class, () -> team.switchLogin(customer, false));
	}

	/** An order of nobody in particular, so the other questions about the test customer stay the same. */
	private static long order(String status, LocalDate day) {
		String ref = "waiting-" + java.util.UUID.randomUUID().toString().substring(0, 20);
		jdbc.update("insert into orders (client_ref, created_at, customer_id, delivery_address, delivery_date, "
				+ "delivery_fee, delivery_pincode, estimated_total, payment_method, status, subtotal, updated_at) "
				+ "values (?, now(6), 999999, 'Test address', ?, 0, '411026', 100, 'COD', ?, 100, now(6))",
				ref, day, status);
		return jdbc.queryForObject("select id from orders where client_ref = ?", Long.class, ref);
	}
}
