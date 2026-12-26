package com.tazatokri;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.jdbc.core.JdbcTemplate;

import com.tazatokri.auth.JwtService;
import com.tazatokri.order.OrderResponse;
import com.tazatokri.order.OrderService;
import com.tazatokri.user.Role;
import com.tazatokri.user.User;
import com.tazatokri.user.UserRepository;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/** A customer searches their own past orders, on a real MySQL database (provided by CI, never the live one). */
class OrderSearchRealMySqlTest {

	private static final String OWNER = "9999999999";
	private static final String BUYER = "9000000131";
	private static final String NEIGHBOUR = "9000000132";

	private static ConfigurableApplicationContext app;
	private static JdbcTemplate jdbc;

	/** The buyer's orders: two old ones with okra, then 25 newer ones with onion only. */
	private static long firstOkra;
	private static long secondOkra;
	private static final List<Long> ONIONS = new ArrayList<>();
	/** Somebody else's order, with okra as well. */
	private static long neighbours;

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
				"--app.storage.local-dir=${java.io.tmpdir}/tazatokri-order-search-test",
				"--app.jwt.secret=test-isolated-jwt-secret-for-tests-only-must-be-32bytes-long",
				"--app.jwt.expiration-minutes=60",
				"--app.bootstrap.owner-password=TestOwner@123");
		jdbc = app.getBean(JdbcTemplate.class);
		cleanUp();
		long buyer = customer(BUYER);
		long neighbour = customer(NEIGHBOUR);
		long okra = veg("Okra for the search test", "भेंडी", "भिंडी");
		long onion = veg("Onion for the search test", "कांदा", "प्याज");
		firstOkra = order(buyer, onion, okra);
		neighbours = order(neighbour, okra);
		secondOkra = order(buyer, okra);
		for (int i = 0; i < 25; i++) ONIONS.addFirst(order(buyer, onion));
	}

	@AfterAll
	static void stop() {
		if (app != null) {
			cleanUp();
			app.close();
		}
	}

	private static void cleanUp() {
		String people = "(select id from users where phone in ('" + BUYER + "', '" + NEIGHBOUR + "'))";
		jdbc.update("delete from order_items where order_id in (select id from orders where customer_id in " + people + ")");
		jdbc.update("delete from orders where customer_id in " + people);
		jdbc.update("delete from user_roles where user_id in " + people);
		jdbc.update("delete from users where phone in (?, ?)", BUYER, NEIGHBOUR);
		jdbc.update("delete from vegetables where name_en like '% for the search test'");
	}

	private static long customer(String phone) {
		User u = new User();
		u.setFullName("Made Up");
		u.setPhone(phone);
		u.setPasswordHash("x");
		u.setRoles(new HashSet<>(Set.of(Role.CUSTOMER)));
		return app.getBean(UserRepository.class).save(u).getId();
	}

	private static long veg(String name, String nameMr, String nameHi) {
		jdbc.update("insert ignore into categories (active, name) values (1, 'Test search')");
		jdbc.update("insert into vegetables (active, available, base_unit, created_at, name_en, name_mr, name_hi, updated_at, "
				+ "category_id) values (1, 1, 'KG', now(6), ?, ?, ?, now(6), "
				+ "(select id from categories where name = 'Test search'))", name, nameMr, nameHi);
		return jdbc.queryForObject("select id from vegetables where name_en = ?", Long.class, name);
	}

	private static long order(long customer, long... vegetables) {
		String ref = "search-" + System.nanoTime();
		jdbc.update("insert into orders (client_ref, created_at, customer_id, delivery_address, delivery_date, delivery_fee, "
				+ "delivery_pincode, estimated_total, payment_method, status, subtotal, updated_at) "
				+ "values (?, now(6), ?, 'Test Lane 1', curdate(), 0, '411026', 200, 'COD', 'DELIVERED', 200, now(6))", ref, customer);
		long id = jdbc.queryForObject("select id from orders where client_ref = ?", Long.class, ref);
		for (long vegetable : vegetables) {
			jdbc.update("insert into order_items (estimated_line_total, quantity, unit_price, order_id, vegetable_id) "
					+ "values (100, 1, 100, ?, ?)", id, vegetable);
		}
		return id;
	}

	private static List<Long> search(String phone, String words, int page) {
		return app.getBean(OrderService.class).list(phone, page, words).stream().map(OrderResponse::id).toList();
	}

	@ParameterizedTest
	@ValueSource(strings = { "okra", "भेंडी", "भिंडी", "bhindi", "bhen", "भें", "bhendee" })
	void findsOldOrdersInEveryLanguageAndSpelling(String words) {
		List<Long> firstPage = search(BUYER, null, 0);
		assertTrue(!firstPage.contains(firstOkra) && !firstPage.contains(secondOkra), "without a search they are not loaded");
		assertEquals(List.of(secondOkra, firstOkra), search(BUYER, words, 0));
	}

	@Test
	void aLongResultComesInPartsNewestFirst() {
		List<Long> all = new ArrayList<>(ONIONS);
		all.add(firstOkra); // it has onions as well
		assertEquals(all.subList(0, 20), search(BUYER, "कांदा", 0));
		assertEquals(all.subList(20, 26), search(BUYER, "कांदा", 1));
		assertEquals(List.of(), search(BUYER, "कांदा", 2));
	}

	@Test
	void findsAnOrderByItsNumber() {
		String number = String.valueOf(firstOkra);
		StringBuilder devanagari = new StringBuilder();
		for (char digit : number.toCharArray()) devanagari.append((char) ('०' + digit - '0'));
		for (String words : List.of(number, "#" + number, "Order " + number, "ऑर्डर क्रमांक " + devanagari)) {
			assertTrue(search(BUYER, words, 0).contains(firstOkra), words);
		}
		// the first digits are enough, and digits never mean a vegetable that has them in its name
		String firstDigit = String.valueOf(ONIONS.getFirst()).substring(0, 1);
		veg(firstDigit + " star corn for the search test", "मका", "मक्का");
		assertTrue(search(BUYER, firstDigit, 0).contains(ONIONS.getFirst()));
	}

	@Test
	void nothingIsFoundForOtherWordsAndEverythingWithoutWords() {
		assertEquals(List.of(), search(BUYER, "ginger", 0), "a vegetable they never ordered");
		assertEquals(List.of(), search(BUYER, "refund", 0));
		assertEquals(List.of(), search(BUYER, "%", 0));
		assertEquals(List.of(), search(BUYER, "9".repeat(500), 0));
		assertEquals(ONIONS.subList(0, 20), search(BUYER, "  ", 0));
	}

	@Test
	void neverFindsAnotherCustomersOrders() throws Exception {
		String number = String.valueOf(neighbours);
		assertEquals(List.of(neighbours), search(NEIGHBOUR, "भेंडी", 0));
		assertEquals(List.of(neighbours), search(NEIGHBOUR, number, 0));
		assertTrue(!search(BUYER, "भेंडी", 0).contains(neighbours) && !search(BUYER, number, 0).contains(neighbours));

		// the same through the real address, where the login says whose orders these are
		assertEquals(List.of(secondOkra, firstOkra), ask("भेंडी", BUYER));
		assertEquals(List.of(neighbours), ask("भेंडी", NEIGHBOUR));
		assertTrue(!ask(number, BUYER).contains(neighbours));
		assertEquals(403, send("okra", OWNER).statusCode());
		assertEquals(401, send("okra", null).statusCode());
	}

	private static List<Long> ask(String words, String phone) throws Exception {
		HttpResponse<String> answer = send(words, phone);
		assertEquals(200, answer.statusCode());
		List<Long> ids = new ArrayList<>();
		for (JsonNode order : new ObjectMapper().readTree(answer.body())) ids.add(order.get("id").asLong());
		return ids;
	}

	private static HttpResponse<String> send(String words, String phone) throws Exception {
		String port = app.getEnvironment().getProperty("local.server.port");
		HttpRequest.Builder request = HttpRequest.newBuilder(URI.create("http://localhost:" + port
				+ "/api/customer/orders?page=0&q=" + URLEncoder.encode(words, StandardCharsets.UTF_8)));
		if (phone != null) {
			User u = app.getBean(UserRepository.class).findByPhone(phone).orElseThrow();
			request.header("Authorization", "Bearer " + app.getBean(JwtService.class).generateToken(u));
		}
		try (HttpClient http = HttpClient.newHttpClient()) {
			return http.send(request.build(), HttpResponse.BodyHandlers.ofString());
		}
	}
}
