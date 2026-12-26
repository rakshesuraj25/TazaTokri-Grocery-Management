package com.tazatokri;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.jdbc.core.JdbcTemplate;

import com.tazatokri.catalog.PublicCatalogService;
import com.tazatokri.catalog.PublicVegetableResponse;
import com.tazatokri.common.InsufficientStockException;
import com.tazatokri.inventory.InventoryService;
import com.tazatokri.inventory.MovementType;
import com.tazatokri.inventory.StockCount;
import com.tazatokri.inventory.StockCountService;
import com.tazatokri.order.IfUnavailable;
import com.tazatokri.order.OrderFlowService;
import com.tazatokri.order.OrderItemRequest;
import com.tazatokri.order.OrderPaymentMethod;
import com.tazatokri.order.OrderReplacementService;
import com.tazatokri.order.OrderResponse;
import com.tazatokri.order.OrderService;
import com.tazatokri.order.PackRequest;
import com.tazatokri.order.PlaceOrderRequest;
import com.tazatokri.pricing.RealWastage;
import com.tazatokri.shop.ShopRules;
import com.tazatokri.shop.ShopRulesRepository;

/** Phase 8 on a real MySQL database (provided by CI, never the live one). */
class CorrectStockRealMySqlTest {

	private static final String OWNER = "9999999999";
	private static final String CUSTOMER = "9000000081";

	private static ConfigurableApplicationContext app;
	private static JdbcTemplate jdbc;
	private static long customer;
	private static long address;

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
				"--app.storage.local-dir=${java.io.tmpdir}/tazatokri-correct-stock-test",
				"--app.jwt.secret=test-isolated-jwt-secret-for-tests-only-must-be-32bytes-long",
				"--app.jwt.expiration-minutes=60",
				"--app.bootstrap.owner-password=TestOwner@123");
		jdbc = app.getBean(JdbcTemplate.class);
		jdbc.update("insert ignore into users (full_name, phone, password_hash, active, created_at) "
				+ "values ('Test Buyer', ?, 'x', 1, now(6))", CUSTOMER);
		customer = jdbc.queryForObject("select id from users where phone = ?", Long.class, CUSTOMER);
		jdbc.update("insert into addresses (active, created_at, default_address, label, line1, pincode, user_id) "
				+ "values (1, now(6), 1, 'Home', 'Test Lane 1', '411026', ?)", customer);
		address = jdbc.queryForObject("select max(id) from addresses where user_id = ?", Long.class, customer);
	}

	@AfterAll
	static void stop() {
		if (app != null) {
			app.getBean(ShopRulesRepository.class).deleteAll();
			app.close();
		}
	}

	private static BigDecimal d(String s) {
		return new BigDecimal(s);
	}

	/** A new vegetable with a price, one 1 kg pack and this much stock. */
	private static long veg(String name, String price, String stock) {
		String unique = name + " " + System.nanoTime();
		jdbc.update("insert ignore into categories (active, name) values (1, 'Test 8')");
		Long category = jdbc.queryForObject("select id from categories where name = 'Test 8'", Long.class);
		jdbc.update("insert into vegetables (active, available, base_unit, created_at, name_en, updated_at, category_id) "
				+ "values (1, 1, 'KG', now(6), ?, now(6), ?)", unique, category);
		Long id = jdbc.queryForObject("select id from vegetables where name_en = ?", Long.class, unique);
		jdbc.update("insert into vegetable_units (active, default_option, label, quantity_in_base_unit, vegetable_id) "
				+ "values (1, 1, '1kg', 1, ?)", id);
		app.getBean(com.tazatokri.pricing.PricingService.class).setPrice(id, d(price), null,
				com.tazatokri.pricing.PriceSource.MANUAL, OWNER);
		app.getBean(InventoryService.class).record(id, MovementType.PURCHASE, d(stock), "test", null, null, OWNER);
		return id;
	}

	private static PublicVegetableResponse shown(long id) {
		return app.getBean(PublicCatalogService.class).list().stream().filter(v -> v.id().equals(id)).findFirst().orElseThrow();
	}

	private static void price(long id, String price) {
		app.getBean(com.tazatokri.pricing.PricingService.class).setPrice(id, d(price), null,
				com.tazatokri.pricing.PriceSource.MANUAL, OWNER);
	}

	private static BigDecimal stock(long id) {
		return app.getBean(InventoryService.class).currentStock(id);
	}

	private static OrderResponse order(long veg, int kg, IfUnavailable choice) {
		Long unit = jdbc.queryForObject("select id from vegetable_units where vegetable_id = ?", Long.class, veg);
		return app.getBean(OrderService.class).place(new PlaceOrderRequest("t8-" + System.nanoTime(), address,
				OrderPaymentMethod.COD, List.of(new OrderItemRequest(veg, unit, kg)), List.of(), null, null, choice), CUSTOMER);
	}

	private static void keepKg(String kg) {
		ShopRulesRepository repo = app.getBean(ShopRulesRepository.class);
		ShopRules r = repo.findById(ShopRules.SINGLETON_ID).orElseGet(ShopRules::new);
		r.setKeepKg(d(kg));
		r.setUpdatedAt(LocalDateTime.now());
		repo.save(r);
	}

	@Test
	void onlineOrdersCannotTakeTheCountersPart() {
		long id = veg("Reserve", "100", "5");
		keepKg("2");
		try {
			assertEquals(0, d("3").compareTo(shown(id).availableStock()));
			InsufficientStockException e = assertThrows(InsufficientStockException.class, () -> order(id, 4, null));
			assertTrue(e.getMessage().startsWith("Only 3 KG"), e.getMessage());
			assertEquals(0, d("5").compareTo(stock(id)), "the refused order took nothing");
			order(id, 3, null);
			assertEquals(0, d("2").compareTo(stock(id)));
			// the counter itself may sell its part
			app.getBean(InventoryService.class).record(id, MovementType.SHOP_SALE, d("2"), null, null, null, OWNER);
		} finally {
			keepKg("0");
		}
	}

	@Test
	void aLowerPriceIsShownAsCheaperForOneDay() {
		long id = veg("Cheaper", "80", "5");
		LocalDateTime now = LocalDateTime.now(app.getBean(java.time.Clock.class));
		assertNull(shown(id).priceBefore(), "a new vegetable was never dearer");
		jdbc.update("update vegetable_prices set created_at = ? where vegetable_id = ?", now.minusDays(3), id);
		assertNull(shown(id).priceBefore(), "an old price is no news");

		price(id, "600"); // typed wrong, then corrected
		price(id, "80");
		assertNull(shown(id).priceBefore(), "a corrected mistake is not a lower price");
		price(id, "78");
		assertNull(shown(id).priceBefore(), "too small to mention");
		price(id, "60");
		assertEquals(0, d("80").compareTo(shown(id).priceBefore()));
		price(id, "90");
		assertNull(shown(id).priceBefore(), "dearer now");

		price(id, "60");
		jdbc.update("update vegetable_prices set created_at = ? where vegetable_id = ? and price_per_unit <> 80",
				now.minusHours(25), id);
		assertNull(shown(id).priceBefore(), "only for one day");
	}

	@Test
	void replacementIsPackedAndTheMissingItemGoesBack() {
		long missing = veg("Missing", "160", "5");
		long similar = veg("Similar", "300", "5");
		OrderResponse o = order(missing, 1, IfUnavailable.REPLACE);
		OrderFlowService flow = app.getBean(OrderFlowService.class);
		flow.confirm(o.id(), OWNER);
		OrderReplacementService replacements = app.getBean(OrderReplacementService.class);
		replacements.replace(o.id(), missing, similar, d("1"), OWNER);
		replacements.undo(o.id(), missing, OWNER);
		assertEquals(0, d("5").compareTo(stock(similar)));
		OrderResponse r = replacements.replace(o.id(), missing, similar, d("1"), OWNER);
		assertEquals(2, r.items().size());

		OrderResponse packed = flow.pack(o.id(), new PackRequest(List.of(new PackRequest.Line(missing, d("0")),
				new PackRequest.Line(similar, d("1.1")))), OWNER);
		assertEquals(0, d("160").add(o.deliveryFee()).compareTo(packed.finalTotal()), "never more than ordered");
		assertEquals(0, d("5").compareTo(stock(missing)));
		assertEquals(0, d("3.9").compareTo(stock(similar)));
	}

	@Test
	void aStaffCountChangesTheStockOnlyWhenAccepted() {
		long id = veg("Count", "50", "5");
		StockCountService counts = app.getBean(StockCountService.class);
		counts.count(id, d("4"), OWNER, false);
		StockCountService.Count c = counts.count(id, d("4.5"), OWNER, false);
		assertEquals(StockCount.Status.WAITING, c.status());
		assertEquals(0, d("5").compareTo(stock(id)));
		List<StockCountService.Waiting> waiting = counts.waiting().stream().filter(w -> w.vegetableId().equals(id)).toList();
		assertEquals(1, waiting.size(), "the first count was replaced");
		assertEquals(0, d("-25").compareTo(waiting.get(0).value()));

		// a sale after counting must not be lost
		app.getBean(InventoryService.class).record(id, MovementType.SHOP_SALE, d("1"), null, null, null, OWNER);
		counts.accept(c.id(), OWNER);
		assertEquals(0, d("3.5").compareTo(stock(id)));
		assertFalse(counts.today().isEmpty());
	}

	@Test
	void realWastageNeedsThreePurchases() {
		long id = veg("Waste", "50", "10");
		InventoryService inventory = app.getBean(InventoryService.class);
		inventory.record(id, MovementType.WASTAGE, d("3"), "Spoiled", null, null, OWNER);
		RealWastage wastage = app.getBean(RealWastage.class);
		assertFalse(wastage.percentById().containsKey(id));
		inventory.record(id, MovementType.PURCHASE, d("10"), "test", null, null, OWNER);
		inventory.record(id, MovementType.PURCHASE, d("10"), "test", null, null, OWNER);
		assertEquals(0, d("10.0").compareTo(wastage.percentById().get(id)));
		assertFalse(wastage.usedForPrices());
	}
}
