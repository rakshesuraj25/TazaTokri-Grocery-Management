package com.tazatokri;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.jdbc.core.JdbcTemplate;

import com.tazatokri.order.CustomerOrderRepository;
import com.tazatokri.order.OrderStatus;
import com.tazatokri.purchase.PurchaseItemRepository;
import com.tazatokri.push.PushService;
import com.tazatokri.push.PushSubscriptionRepository;
import com.tazatokri.user.Role;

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
}
