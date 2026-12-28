package com.tazatokri;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.jdbc.core.JdbcTemplate;

import com.tazatokri.ai.AiAssistantService;
import com.tazatokri.catalog.Vegetable;
import com.tazatokri.catalog.VegetableRepository;
import com.tazatokri.forecast.DailySales;
import com.tazatokri.forecast.SalesHistory;
import com.tazatokri.inventory.BuyListService;
import com.tazatokri.inventory.InventoryInsightsService;
import com.tazatokri.inventory.StockMovementRepository;
import com.tazatokri.pricing.PriceEffectService;
import com.tazatokri.pricing.PricingService;
import com.tazatokri.purchase.PurchaseItemRequest;
import com.tazatokri.purchase.PurchaseRequest;
import com.tazatokri.purchase.PurchaseService;
import com.tazatokri.report.BusinessIntelligenceReport;
import com.tazatokri.report.ReportService;

/** Phase 11 on a real MySQL database (provided by CI, never the live one): adding up sales per day. */
class SmarterBuyingRealMySqlTest {

	private static final LocalDate TODAY = LocalDate.now(ZoneId.of("Asia/Kolkata"));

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
				"--app.storage.local-dir=${java.io.tmpdir}/tazatokri-smarter-buying-test",
				"--app.jwt.secret=test-isolated-jwt-secret-for-tests-only-must-be-32bytes-long",
				"--app.jwt.expiration-minutes=60",
				"--app.bootstrap.owner-password=TestOwner@123");
		jdbc = app.getBean(JdbcTemplate.class);
	}

	@AfterAll
	static void stop() {
		if (app != null) app.close();
	}

	private static long vegetable() {
		String unique = "Forecast " + System.nanoTime();
		jdbc.update("insert ignore into categories (active, name) values (1, 'Test 11')");
		Long category = jdbc.queryForObject("select id from categories where name = 'Test 11'", Long.class);
		jdbc.update("insert into vegetables (active, available, base_unit, created_at, name_en, updated_at, category_id) "
				+ "values (1, 1, 'KG', now(6), ?, now(6), ?)", unique, category);
		return jdbc.queryForObject("select id from vegetables where name_en = ?", Long.class, unique);
	}

	private static void sold(long vegetable, LocalDate day, String time, String kg, String money, String status) {
		String ref = "forecast-" + System.nanoTime();
		jdbc.update("insert into sales (client_ref, created_at, created_by, payment_method, total_amount, status) "
				+ "values (?, ?, 1, 'CASH', ?, ?)", ref, day + " " + time, money, status);
		jdbc.update("insert into sale_items (line_total, quantity, unit_price, sale_id, vegetable_id) "
				+ "select ?, ?, 40, id, ? from sales where client_ref = ?", money, kg, vegetable, ref);
	}

	@Test
	void salesAreAddedUpPerDayAndTheNewReportsRun() {
		long id = vegetable();
		sold(id, TODAY.minusDays(1), "00:05:00", "1.5", "60", "COMPLETED");
		sold(id, TODAY.minusDays(1), "23:55:00", "2", "80", "COMPLETED");
		sold(id, TODAY.minusDays(2), "12:00:00", "4", "160", "COMPLETED");
		sold(id, TODAY.minusDays(2), "12:00:00", "9", "360", "CANCELLED");
		sold(id, TODAY, "00:00:00", "7", "280", "COMPLETED"); // today is not over

		SalesHistory h = app.getBean(DailySales.class).history();
		assertEquals(3.5, h.sold(id, TODAY.minusDays(1)).qty(), 0.0001);
		assertEquals(140, h.sold(id, TODAY.minusDays(1)).money(), 0.0001);
		assertEquals(4, h.sold(id, TODAY.minusDays(2)).qty(), 0.0001);
		assertFalse(h.days().containsKey(TODAY));

		BuyListService.BuyList list = app.getBean(BuyListService.class).tomorrow(2, 50);
		assertNotNull(list.forecast());
		assertFalse(list.forecast().inUse());
		assertNotNull(app.getBean(PriceEffectService.class).report());
	}

	private static Long buyTenKg(long supplier, long vegetable, String rate) {
		return app.getBean(PurchaseService.class).create(new PurchaseRequest(supplier, LocalDate.now(), BigDecimal.ZERO,
				null, null, null, List.of(new PurchaseItemRequest(vegetable, BigDecimal.TEN, new BigDecimal(rate)))),
				"9999999999").id();
	}

	private static void same(String expected, BigDecimal actual) {
		assertEquals(0, new BigDecimal(expected).compareTo(actual), expected + " expected, but it is " + actual);
	}

	/** Rs 300 typed instead of Rs 30, cancelled and entered again: only the second purchase may count. */
	@Test
	void aCancelledPurchaseCountsInNoPriceAndNoReport() {
		Long tomato = vegetable();
		String farmer = "Farmer " + System.nanoTime();
		jdbc.update("insert into suppliers (active, created_at, name, type) values (1, now(6), ?, 'FARMER')", farmer);
		Long supplier = jdbc.queryForObject("select id from suppliers where name = ?", Long.class, farmer);
		Long wrong = buyTenKg(supplier, tomato, "300");
		app.getBean(PurchaseService.class).cancel(wrong, "typed 300 instead of 30", "9999999999");
		Long right = buyTenKg(supplier, tomato, "30");

		var price = app.getBean(PricingService.class).suggest(tomato);
		same("30", price.averageLandedCost());
		same("40", price.suggestedPrice()); // 30 with 5 % wastage and 20 % margin, rounded up

		BusinessIntelligenceReport report = app.getBean(ReportService.class).intelligence(LocalDate.now(), LocalDate.now());
		same("300", report.inventoryValuation().items().stream().filter(v -> tomato.equals(v.vegetableId()))
				.findFirst().orElseThrow().estimatedValue());
		assertEquals(List.of(right), report.freshnessBatches().stream().filter(b -> tomato.equals(b.vegetableId()))
				.map(BusinessIntelligenceReport.PurchaseBatchLine::purchaseId).toList());

		var bought = app.getBean(StockMovementRepository.class).boughtAndWastedSince(LocalDateTime.now().minusDays(1))
				.stream().filter(m -> tomato.equals(m.getVegetableId())).findFirst().orElseThrow();
		same("10", bought.getBought());
		assertEquals(1, bought.getPurchases());
	}

	private static void moved(long vegetable, String kg) {
		jdbc.update("insert into stock_movements (created_at, created_by, quantity, type, vegetable_id) "
				+ "values (now(6), 1, ?, 'ADJUSTMENT', ?)", kg, vegetable);
	}

	@Test
	void aNewNameWithoutPriceAndStockGivesNoWarnings() {
		long newName = vegetable();
		long priced = vegetable();
		jdbc.update("insert into vegetable_prices (created_at, created_by, price_per_unit, source, vegetable_id) "
				+ "values (now(6), 1, 40, 'MANUAL', ?)", priced);
		long inStock = vegetable();
		moved(inStock, "5");
		long emptyAgain = vegetable();
		moved(emptyAgain, "5");
		moved(emptyAgain, "-5");

		Set<Long> sold = app.getBean(VegetableRepository.class).findSoldHere().stream().map(Vegetable::getId)
				.collect(Collectors.toSet());
		assertTrue(sold.containsAll(List.of(priced, inStock)));
		assertFalse(sold.contains(newName));
		assertFalse(sold.contains(emptyAgain));

		Set<Long> watched = app.getBean(InventoryInsightsService.class).getDashboard(7).products().stream()
				.map(InventoryInsightsService.ProductDemandInsight::vegetableId).collect(Collectors.toSet());
		assertTrue(watched.contains(priced)); // a price and no stock: "out of stock" is a real warning
		assertFalse(watched.contains(newName));
	}

	@Test
	void theBillPhotoScoreIsKeptAsTwoCounts() {
		AiAssistantService ai = app.getBean(AiAssistantService.class);
		jdbc.update("insert into ai_extraction_logs (workflow_type, source_type, actor_phone, status, extracted_lines_count, "
				+ "matched_lines_count, created_at) values ('PURCHASE_INVOICE', 'IMAGE', '9999999999', 'SUCCESS', 10, 10, now(6))");
		Long id = jdbc.queryForObject("select max(id) from ai_extraction_logs", Long.class);
		int before = ai.getStatus().photoScore().right();
		ai.photoChecked(id, 10, 9, "9999999999");
		assertEquals(before + 9, ai.getStatus().photoScore().right());
	}
}
