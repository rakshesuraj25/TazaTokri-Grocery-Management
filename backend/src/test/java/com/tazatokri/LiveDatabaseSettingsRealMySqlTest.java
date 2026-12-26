package com.tazatokri;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.io.IOException;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Properties;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.core.io.ClassPathResource;
import org.springframework.core.io.support.PropertiesLoaderUtils;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

import com.tazatokri.catalog.Category;
import com.tazatokri.catalog.CategoryRepository;
import com.tazatokri.common.InsufficientStockException;
import com.tazatokri.inventory.InventoryService;
import com.tazatokri.inventory.MovementType;
import com.tazatokri.pricing.PriceSource;
import com.tazatokri.pricing.PricingService;
import com.tazatokri.sales.SaleItemRequest;
import com.tazatokri.sales.SalePaymentMethod;
import com.tazatokri.sales.SaleRequest;
import com.tazatokri.sales.SaleService;
import com.zaxxer.hikari.HikariDataSource;

/**
 * The live app keeps its database connections with autocommit off (application-prod.properties). With exactly those
 * settings a bill must really be saved, and a bill that fails must leave nothing behind. Everything is checked through
 * a second connection, which sees only what was saved. A real MySQL (provided by CI, never the live one).
 */
class LiveDatabaseSettingsRealMySqlTest {

	private static final String URL = "jdbc:mysql://localhost:3307/tazatokri_phase6a3_test?createDatabaseIfNotExist=true"
			+ "&useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=Asia/Kolkata";
	private static final String USER = "tazatokri_test";
	private static final String PASSWORD = "tazatokri_test_pass";
	private static final String OWNER = "9999999999";

	private static ConfigurableApplicationContext app;
	private static JdbcTemplate outside;

	@BeforeAll
	static void start() throws IOException {
		List<String> settings = new ArrayList<>(List.of(
				"--spring.datasource.url=" + URL,
				"--spring.datasource.username=" + USER,
				"--spring.datasource.password=" + PASSWORD,
				"--spring.flyway.enabled=true",
				"--spring.flyway.user=" + USER,
				"--spring.flyway.password=" + PASSWORD,
				"--spring.flyway.baseline-on-migrate=false",
				"--spring.jpa.hibernate.ddl-auto=validate",
				"--server.port=0",
				"--app.storage.local-dir=${java.io.tmpdir}/tazatokri-live-settings-test",
				"--app.jwt.secret=test-isolated-jwt-secret-for-tests-only-must-be-32bytes-long",
				"--app.jwt.expiration-minutes=60",
				"--app.bootstrap.owner-password=TestOwner@123"));
		Properties live = PropertiesLoaderUtils.loadProperties(new ClassPathResource("application-prod.properties"));
		live.stringPropertyNames().stream().filter(name -> name.startsWith("spring.datasource.hikari."))
				.forEach(name -> settings.add("--" + name + "=" + live.getProperty(name)));
		app = new SpringApplicationBuilder(TazatokriBackendApplication.class).run(settings.toArray(String[]::new));
		outside = new JdbcTemplate(new DriverManagerDataSource(URL, USER, PASSWORD));
	}

	@AfterAll
	static void stop() {
		if (app != null) app.close();
	}

	private static BigDecimal d(String s) {
		return new BigDecimal(s);
	}

	private static long count(String what, Object... values) {
		return outside.queryForObject("select count(*) from " + what, Long.class, values);
	}

	private static long veg(String price, String stock) {
		String unique = "Live settings " + System.nanoTime();
		Category category = new Category();
		category.setName(unique);
		category.setActive(true);
		Long categoryId = app.getBean(CategoryRepository.class).save(category).getId(); // no transaction around it
		assertEquals(1, count("categories where name = ?", unique), "a single save is really saved");
		outside.update("insert into vegetables (active, available, base_unit, created_at, name_en, updated_at, category_id) "
				+ "values (1, 1, 'KG', now(6), ?, now(6), ?)", unique, categoryId);
		Long id = outside.queryForObject("select id from vegetables where name_en = ?", Long.class, unique);
		app.getBean(PricingService.class).setPrice(id, d(price), null, PriceSource.MANUAL, OWNER);
		app.getBean(InventoryService.class).record(id, MovementType.PURCHASE, d(stock), "test", null, null, OWNER);
		assertEquals(1, count("vegetable_prices where vegetable_id = ?", id));
		assertEquals(1, count("stock_movements where vegetable_id = ?", id));
		return id;
	}

	private static SaleRequest bill(String ref, SaleItemRequest... items) {
		return new SaleRequest(ref, SalePaymentMethod.CASH, List.of(items));
	}

	@Test
	void theAppRunsWithTheLiveSettings() {
		HikariDataSource pool = app.getBean(HikariDataSource.class);
		assertFalse(pool.isAutoCommit());
		assertEquals("false", pool.getDataSourceProperties().getProperty("readOnlyPropagatesToServer"));
	}

	@Test
	void aBillIsReallySaved() {
		long first = veg("40", "5");
		long second = veg("30", "5");
		String ref = "live-" + System.nanoTime();
		Long id = app.getBean(SaleService.class)
				.create(bill(ref, new SaleItemRequest(first, d("1.5")), new SaleItemRequest(second, d("2"))), OWNER).id();
		assertEquals(1, count("sales where client_ref = ? and total_amount = 120", ref));
		assertEquals(2, count("sale_items where sale_id = ?", id));
		assertEquals(0, d("3.5").compareTo(outside.queryForObject(
				"select sum(quantity) from stock_movements where vegetable_id = ?", BigDecimal.class, first)));
	}

	@Test
	void aBillThatFailsLeavesNothingBehind() {
		long enough = veg("40", "5");
		long tooLittle = veg("30", "1");
		String ref = "live-" + System.nanoTime();
		assertThrows(InsufficientStockException.class, () -> app.getBean(SaleService.class)
				.create(bill(ref, new SaleItemRequest(enough, d("1")), new SaleItemRequest(tooLittle, d("2"))), OWNER));
		assertEquals(0, count("sales where client_ref = ?", ref));
		assertEquals(0, count("sale_items where vegetable_id = ?", enough));
		assertEquals(1, count("stock_movements where vegetable_id = ?", enough), "only the purchase");
	}
}
