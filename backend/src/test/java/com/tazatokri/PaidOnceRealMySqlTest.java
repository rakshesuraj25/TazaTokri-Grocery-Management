package com.tazatokri;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.math.BigDecimal;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.Statement;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.TestPropertySource;

import com.tazatokri.common.BadRequestException;
import com.tazatokri.delivery.DeliveryService;
import com.tazatokri.inventory.InventoryService;
import com.tazatokri.order.OrderFlowService;
import com.tazatokri.order.OrderItemRequest;
import com.tazatokri.order.OrderPaymentMethod;
import com.tazatokri.order.OrderService;
import com.tazatokri.order.PackRequest;
import com.tazatokri.order.PlaceOrderRequest;
import com.tazatokri.payment.OnlinePaymentService;
import com.tazatokri.purchase.PurchaseItemRequest;
import com.tazatokri.purchase.PurchaseRequest;
import com.tazatokri.purchase.PurchaseService;

/**
 * Money and goods move once, also when something goes wrong: a refund that fails, a customer who pays twice, an order
 * cancelled while it is with a rider, and two taps on "Cancel" of a purchase.
 */
@SpringBootTest
@TestPropertySource(properties = {
		"spring.datasource.url=jdbc:mysql://localhost:3307/tazatokri_phase6a3_test?createDatabaseIfNotExist=true&useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=Asia/Kolkata",
		"spring.datasource.username=tazatokri_test",
		"spring.datasource.password=tazatokri_test_pass",
		"spring.flyway.enabled=true",
		"spring.flyway.user=tazatokri_test",
		"spring.flyway.password=tazatokri_test_pass",
		"spring.flyway.baseline-on-migrate=false",
		"spring.jpa.hibernate.ddl-auto=none",
		"app.jwt.secret=test-isolated-jwt-secret-for-tests-only-must-be-32bytes-long",
		"app.jwt.expiration-minutes=60",
		"app.bootstrap.owner-password=TestOwner@123"
})
class PaidOnceRealMySqlTest {

	private static final String JDBC_URL = "jdbc:mysql://localhost:3307/tazatokri_phase6a3_test"
			+ "?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=Asia/Kolkata";
	private static final long CUSTOMER = 99980L, STAFF = 99981L, RIDER = 99982L, TOMATO = 99980L, SUPPLIER = 99980L;
	private static final String CUSTOMER_PHONE = "9000099980", STAFF_PHONE = "9000099981", RIDER_PHONE = "9000099982";

	@Autowired OrderService orders;
	@Autowired OrderFlowService flow;
	@Autowired DeliveryService delivery;
	@Autowired OnlinePaymentService online;
	@Autowired PurchaseService purchases;
	@Autowired InventoryService inventory;

	@BeforeEach
	void seed() throws Exception {
		String mine = "(SELECT id FROM orders WHERE customer_id = " + CUSTOMER + ")";
		run("SET FOREIGN_KEY_CHECKS = 0",
				"DELETE FROM order_status_history WHERE order_id IN " + mine,
				"DELETE FROM order_items WHERE order_id IN " + mine,
				"DELETE FROM delivery_attempts WHERE order_id IN " + mine,
				"DELETE FROM payments WHERE order_id IN " + mine,
				"DELETE FROM orders WHERE customer_id = " + CUSTOMER,
				"DELETE FROM purchase_items WHERE vegetable_id = " + TOMATO,
				"DELETE FROM purchases WHERE supplier_id = " + SUPPLIER,
				"DELETE FROM suppliers WHERE id = " + SUPPLIER,
				"DELETE FROM stock_movements WHERE vegetable_id = " + TOMATO,
				"DELETE FROM vegetable_units WHERE vegetable_id = " + TOMATO,
				"DELETE FROM vegetable_prices WHERE vegetable_id = " + TOMATO,
				"DELETE FROM vegetables WHERE id = " + TOMATO,
				"DELETE FROM addresses WHERE user_id = " + CUSTOMER,
				"DELETE FROM user_roles WHERE user_id BETWEEN 99980 AND 99982",
				"DELETE FROM users WHERE id BETWEEN 99980 AND 99982",
				"SET FOREIGN_KEY_CHECKS = 1",
				"INSERT INTO users (id, phone, full_name, password_hash, active, created_at) VALUES "
						+ "(99980,'" + CUSTOMER_PHONE + "','Test Customer','x',1,NOW()), "
						+ "(99981,'" + STAFF_PHONE + "','Test Staff','x',1,NOW()), "
						+ "(99982,'" + RIDER_PHONE + "','Test Rider','x',1,NOW())",
				"INSERT INTO user_roles (user_id, role) VALUES (99980,'CUSTOMER'),(99981,'STAFF'),(99982,'DELIVERY')",
				"INSERT INTO addresses (id, user_id, label, line1, pincode, default_address, active, created_at) "
						+ "VALUES (99980,99980,'Home','Flat 1','411026',1,1,NOW())",
				"INSERT INTO categories (id, name, active) VALUES (99980,'Paid Once Category',1) "
						+ "ON DUPLICATE KEY UPDATE active = 1",
				"INSERT INTO vegetables (id, name_en, name_mr, name_hi, category_id, base_unit, active, available, "
						+ "created_at, updated_at) VALUES (99980,'Paid Once Tomato','x','y',99980,'KG',1,1,NOW(),NOW())",
				"INSERT INTO vegetable_units (id, vegetable_id, label, quantity_in_base_unit, default_option, active) "
						+ "VALUES (99980,99980,'1 KG',1.000,1,1)",
				"INSERT INTO vegetable_prices (vegetable_id, price_per_unit, source, note, created_by, created_at) "
						+ "VALUES (99980,40.00,'MANUAL','test',99981,NOW())",
				"INSERT INTO stock_movements (vegetable_id, type, quantity, reference_type, note, created_by, created_at) "
						+ "VALUES (99980,'PURCHASE',50.000,'PURCHASE','test',99981,NOW())",
				"INSERT INTO suppliers (id, name, active, created_at) VALUES (99980,'Paid Once Supplier',1,NOW())");
	}

	private static Connection connect() throws Exception {
		return DriverManager.getConnection(JDBC_URL, "tazatokri_test", "tazatokri_test_pass");
	}

	private static void run(String... statements) throws Exception {
		try (Connection c = connect(); Statement s = c.createStatement()) {
			for (String one : statements) s.executeUpdate(one);
		}
	}

	private static String ask(String question) throws Exception {
		try (Connection c = connect(); Statement s = c.createStatement(); ResultSet r = s.executeQuery(question)) {
			assertTrue(r.next(), question);
			return r.getString(1);
		}
	}

	/** An online order of 10 kg (₹400) that the customer has paid. */
	private long paidOrder() throws Exception {
		long id = orders.place(new PlaceOrderRequest(UUID.randomUUID().toString(), 99980L, OrderPaymentMethod.ONLINE,
				List.of(new OrderItemRequest(TOMATO, TOMATO, 10))), CUSTOMER_PHONE).id();
		pay(id, "first");
		return id;
	}

	private void pay(long order, String name) throws Exception {
		String total = ask("SELECT estimated_total FROM orders WHERE id = " + order);
		String ref = "order_" + name + order;
		run("INSERT INTO payments (order_id, kind, method, status, amount, reference, created_at) VALUES (" + order
				+ ",'COLLECTION','RAZORPAY','PENDING'," + total + ",'" + ref + "',NOW())");
		online.handleCaptured(ref, "pay_" + name + order, new BigDecimal(total).movePointRight(2).longValueExact());
	}

	private void packAndGiveToRider(long id, String kg) {
		flow.confirm(id, STAFF_PHONE);
		flow.pack(id, new PackRequest(List.of(new PackRequest.Line(TOMATO, new BigDecimal(kg)))), STAFF_PHONE);
		delivery.assign(id, RIDER, STAFF_PHONE);
	}

	@Test
	void aRefundThatFailedDoesNotStopTheRiderAtTheDoor() throws Exception {
		long id = paidOrder();
		packAndGiveToRider(id, "9.000");
		run("UPDATE payments SET status = 'FAILED' WHERE kind = 'REFUND' AND order_id = " + id);
		delivery.start(id, RIDER_PHONE);
		delivery.manualOtpOverride(id, "Customer has no network here", STAFF_PHONE);

		delivery.deliver(id, null, RIDER_PHONE);

		assertEquals("DELIVERED", ask("SELECT status FROM orders WHERE id = " + id));
		assertEquals("SUCCESS", ask("SELECT payment_status FROM orders WHERE id = " + id));
		assertEquals("40.00", ask("SELECT SUM(amount) FROM payments WHERE kind = 'REFUND' AND status = 'FAILED' "
				+ "AND order_id = " + id), "the customer is still owed the money, and the owner still sees it");
		assertEquals("1", ask("SELECT COUNT(*) FROM payments WHERE kind = 'REFUND' AND order_id = " + id));
	}

	@Test
	void aSecondPaymentForTheSameOrderGoesBack() throws Exception {
		long id = paidOrder();
		assertEquals("0", ask("SELECT COUNT(*) FROM payments WHERE kind = 'REFUND' AND order_id = " + id));

		pay(id, "second");

		assertEquals("PLACED", ask("SELECT status FROM orders WHERE id = " + id));
		assertEquals(ask("SELECT estimated_total FROM orders WHERE id = " + id),
				ask("SELECT SUM(amount) FROM payments WHERE kind = 'REFUND' AND status = 'PENDING' AND order_id = " + id));
	}

	@Test
	void aLateFailureMessageDoesNotMakeAPaidOrderUnpaid() throws Exception {
		long id = paidOrder();
		run("INSERT INTO payments (order_id, kind, method, status, amount, reference, created_at) VALUES (" + id
				+ ",'COLLECTION','RAZORPAY','PENDING',400,'order_late" + id + "',NOW())");

		online.handleFailed("order_late" + id, "pay_late" + id, "timed out");

		assertEquals("SUCCESS", ask("SELECT payment_status FROM orders WHERE id = " + id));
	}

	@Test
	void aCancelledOrderLeavesTheRidersList() throws Exception {
		long id = paidOrder();
		packAndGiveToRider(id, "10.000");
		assertEquals(1, delivery.myOrders(RIDER_PHONE).size());

		flow.cancelByStaff(id, "Customer called", STAFF_PHONE, true);

		assertEquals(0, delivery.myOrders(RIDER_PHONE).size());
		assertEquals("UNASSIGNED", ask("SELECT status FROM delivery_attempts WHERE order_id = " + id));
		assertEquals("PENDING", ask("SELECT delivery_status FROM orders WHERE id = " + id));
	}

	@Test
	void twoTapsOnCancelTakeAPurchaseOutOfStockOnce() throws Exception {
		for (int round = 0; round < 4; round++) {
			BigDecimal before = inventory.currentStock(TOMATO);
			long id = purchases.create(new PurchaseRequest(SUPPLIER, LocalDate.now(), BigDecimal.ZERO, null, null, null,
					List.of(new PurchaseItemRequest(TOMATO, new BigDecimal("5"), new BigDecimal("20")))), STAFF_PHONE).id();
			ExecutorService pool = Executors.newFixedThreadPool(2);
			CountDownLatch go = new CountDownLatch(1);
			int done = 0;
			try {
				List<Future<Boolean>> taps = List.of(pool.submit(() -> cancel(go, id)), pool.submit(() -> cancel(go, id)));
				go.countDown();
				for (Future<Boolean> tap : taps) if (tap.get()) done++;
			} finally {
				pool.shutdownNow();
			}
			assertEquals(1, done);
			assertEquals(0, before.compareTo(inventory.currentStock(TOMATO)), "stock is what it was before the purchase");
		}
	}

	private boolean cancel(CountDownLatch go, long id) throws Exception {
		go.await();
		try {
			purchases.cancel(id, "Wrong supplier", STAFF_PHONE);
			return true;
		} catch (BadRequestException e) {
			return false;
		}
	}
}
