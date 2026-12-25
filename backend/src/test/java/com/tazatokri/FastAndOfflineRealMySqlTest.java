package com.tazatokri;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.List;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.jdbc.core.JdbcTemplate;

import com.tazatokri.catalog.PublicCatalogController;
import com.tazatokri.catalog.PublicVegetableResponse;
import com.tazatokri.common.BadRequestException;
import com.tazatokri.inventory.InventoryService;
import com.tazatokri.inventory.MovementType;
import com.tazatokri.pricing.PriceSource;
import com.tazatokri.pricing.PricingService;
import com.tazatokri.sales.OfflineSaleRequest;
import com.tazatokri.sales.OfflineSaleService;
import com.tazatokri.sales.SalePaymentMethod;
import com.tazatokri.sales.SaleResponse;

/** Phase 10 on a real MySQL database (provided by CI, never the live one). */
class FastAndOfflineRealMySqlTest {

	private static final String OWNER = "9999999999";

	private static ConfigurableApplicationContext app;
	private static JdbcTemplate jdbc;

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
				"--app.storage.local-dir=${java.io.tmpdir}/tazatokri-offline-bills-test",
				"--app.jwt.secret=test-isolated-jwt-secret-for-tests-only-must-be-32bytes-long",
				"--app.jwt.expiration-minutes=60",
				"--app.bootstrap.owner-password=TestOwner@123");
		jdbc = app.getBean(JdbcTemplate.class);
	}

	@AfterAll
	static void stop() {
		if (app != null) app.close();
	}

	private static BigDecimal d(String s) {
		return new BigDecimal(s);
	}

	private static long veg(String price, String stock) {
		String unique = "Offline " + System.nanoTime();
		jdbc.update("insert ignore into categories (active, name) values (1, 'Test 10')");
		Long category = jdbc.queryForObject("select id from categories where name = 'Test 10'", Long.class);
		jdbc.update("insert into vegetables (active, available, base_unit, created_at, name_en, updated_at, category_id) "
				+ "values (1, 1, 'KG', now(6), ?, now(6), ?)", unique, category);
		Long id = jdbc.queryForObject("select id from vegetables where name_en = ?", Long.class, unique);
		jdbc.update("insert into vegetable_units (active, default_option, label, quantity_in_base_unit, vegetable_id) "
				+ "values (1, 1, '1kg', 1, ?)", id);
		app.getBean(PricingService.class).setPrice(id, d(price), null, PriceSource.MANUAL, OWNER);
		app.getBean(InventoryService.class).record(id, MovementType.PURCHASE, d(stock), "test", null, null, OWNER);
		return id;
	}

	private static PublicVegetableResponse shown(long id) {
		return app.getBean(PublicCatalogController.class).list().stream().filter(v -> v.id().equals(id)).findFirst()
				.orElseThrow();
	}

	private static OfflineSaleRequest bill(String ref, long id, String kg, String price) {
		return new OfflineSaleRequest(ref, SalePaymentMethod.CASH, Instant.now(), false,
				List.of(new OfflineSaleRequest.Item(id, d(kg), d(price))));
	}

	@Test
	void customersSeeANewPriceAndStockAtOnce() {
		long id = veg("40", "5");
		assertEquals(0, d("40").compareTo(shown(id).pricePerUnit()));
		app.getBean(PricingService.class).setPrice(id, d("45"), null, PriceSource.MANUAL, OWNER);
		assertEquals(0, d("45").compareTo(shown(id).pricePerUnit()));
		app.getBean(InventoryService.class).record(id, MovementType.SHOP_SALE, d("2"), null, null, null, OWNER);
		assertEquals(0, d("3").compareTo(shown(id).availableStock()));
	}

	@Test
	void anOfflineBillIsSavedOnceWithItsOwnTime() {
		long id = veg("40", "5");
		OfflineSaleService offline = app.getBean(OfflineSaleService.class);
		OfflineSaleRequest bill = bill("offline-" + System.nanoTime(), id, "1.5", "40");
		SaleResponse first = offline.save(bill, OWNER);
		assertEquals(first.id(), offline.save(bill, OWNER).id());
		assertEquals(0, d("60").compareTo(first.totalAmount()));
		assertEquals(0, d("3.5").compareTo(app.getBean(InventoryService.class).currentStock(id)), "taken once");
		LocalDateTime stored = jdbc.queryForObject("select sold_offline_at from sales where id = ?", LocalDateTime.class,
				first.id());
		LocalDateTime sold = LocalDateTime.ofInstant(bill.soldAt(), ZoneId.of("Asia/Kolkata"));
		assertEquals(sold.truncatedTo(ChronoUnit.MILLIS), stored.truncatedTo(ChronoUnit.MILLIS));
	}

	@Test
	void aBillWithTooLittleStockLeavesNothingBehind() {
		long id = veg("40", "1");
		String ref = "offline-" + System.nanoTime();
		assertThrows(BadRequestException.class,
				() -> app.getBean(OfflineSaleService.class).save(bill(ref, id, "2", "40"), OWNER));
		assertEquals(0L, jdbc.queryForObject("select count(*) from sales where client_ref = ?", Long.class, ref));
		assertEquals(0, d("1").compareTo(app.getBean(InventoryService.class).currentStock(id)));
	}
}
