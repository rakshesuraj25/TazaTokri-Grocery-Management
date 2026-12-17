package com.tazatokri;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.math.BigDecimal;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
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
import com.tazatokri.common.InvalidOrderStateException;
import com.tazatokri.inventory.InventoryService;
import com.tazatokri.order.OrderFlowService;
import com.tazatokri.order.OrderItemRequest;
import com.tazatokri.order.OrderPaymentMethod;
import com.tazatokri.order.OrderService;
import com.tazatokri.order.PackRequest;
import com.tazatokri.order.PlaceOrderRequest;

/**
 * Packing and cancellation against real MySQL: transactions and row locks decide
 * whether stock stays correct, which in-memory fakes cannot show.
 * Uses the same isolated database and settings as Phase 6A.3.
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
class Phase6a4PackCancelRealMySqlTest {

    private static final String JDBC_URL = "jdbc:mysql://localhost:3307/tazatokri_phase6a3_test"
            + "?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=Asia/Kolkata";
    private static final long CUSTOMER = 99970L, STAFF = 99971L, CATEGORY = 99970L, ADDRESS = 99970L;
    private static final long TOMATO = 99970L, ONION = 99971L;
    private static final String CUSTOMER_PHONE = "9000099970", STAFF_PHONE = "9000099971";

    @Autowired OrderService orders;
    @Autowired OrderFlowService flow;
    @Autowired InventoryService inventory;

    private static Connection connect() throws Exception {
        return DriverManager.getConnection(JDBC_URL, "tazatokri_test", "tazatokri_test_pass");
    }

    /** Fresh customer, two vegetables at Rs 40/kg and 20 kg of each. */
    @BeforeEach
    void seed() throws Exception {
        try (Connection c = connect(); Statement s = c.createStatement()) {
            String mine = "(SELECT id FROM orders WHERE customer_id = " + CUSTOMER + ")";
            for (String table : List.of("order_status_history", "order_items", "loyalty_transactions",
                    "promo_redemptions", "notification_logs", "delivery_attempts", "payments")) {
                s.executeUpdate("DELETE FROM " + table + " WHERE order_id IN " + mine);
            }
            s.executeUpdate("DELETE FROM orders WHERE customer_id = " + CUSTOMER);
            String vegs = "(" + TOMATO + "," + ONION + ")";
            s.executeUpdate("DELETE FROM stock_movements WHERE vegetable_id IN " + vegs);
            s.executeUpdate("DELETE FROM vegetable_units WHERE vegetable_id IN " + vegs);
            s.executeUpdate("DELETE FROM vegetable_prices WHERE vegetable_id IN " + vegs);
            s.executeUpdate("DELETE FROM vegetables WHERE id IN " + vegs);
            s.executeUpdate("DELETE FROM addresses WHERE id = " + ADDRESS);
            s.executeUpdate("DELETE FROM user_roles WHERE user_id IN (" + CUSTOMER + "," + STAFF + ")");
            s.executeUpdate("DELETE FROM users WHERE id IN (" + CUSTOMER + "," + STAFF + ")");

            s.executeUpdate("INSERT INTO users (id, phone, full_name, password_hash, active, created_at) VALUES ("
                    + CUSTOMER + ",'" + CUSTOMER_PHONE + "','Pack Test Customer','x',1,NOW()), ("
                    + STAFF + ",'" + STAFF_PHONE + "','Pack Test Staff','x',1,NOW())");
            s.executeUpdate("INSERT INTO user_roles (user_id, role) VALUES (" + CUSTOMER + ",'CUSTOMER'), ("
                    + STAFF + ",'STAFF')");
            s.executeUpdate("INSERT INTO addresses (id, user_id, label, line1, pincode, default_address, active, created_at) "
                    + "VALUES (" + ADDRESS + "," + CUSTOMER + ",'Home','Flat 1','411026',1,1,NOW())");
            s.executeUpdate("INSERT INTO categories (id, name, active) VALUES (" + CATEGORY
                    + ",'Pack Test Category',1) ON DUPLICATE KEY UPDATE active = 1");
            for (long veg : new long[] { TOMATO, ONION }) {
                s.executeUpdate("INSERT INTO vegetables (id, name_en, name_mr, name_hi, category_id, base_unit, active, available, created_at, updated_at) "
                        + "VALUES (" + veg + ",'Pack Test " + veg + "','x" + veg + "','y" + veg + "'," + CATEGORY + ",'KG',1,1,NOW(),NOW())");
                s.executeUpdate("INSERT INTO vegetable_units (id, vegetable_id, label, quantity_in_base_unit, default_option, active) "
                        + "VALUES (" + veg + "," + veg + ",'1 KG',1.000,1,1)");
                s.executeUpdate("INSERT INTO vegetable_prices (vegetable_id, price_per_unit, source, note, created_by, created_at) "
                        + "VALUES (" + veg + ",40.00,'MANUAL','test'," + STAFF + ",NOW())");
                s.executeUpdate("INSERT INTO stock_movements (vegetable_id, type, quantity, reference_type, note, created_by, created_at) "
                        + "VALUES (" + veg + ",'PURCHASE',20.000,'PURCHASE','test'," + STAFF + ",NOW())");
            }
        }
    }

    /** A confirmed COD order for 4 kg tomato and 4 kg onion. */
    private Long confirmedOrder() {
        Long id = orders.place(new PlaceOrderRequest(UUID.randomUUID().toString(), ADDRESS, OrderPaymentMethod.COD,
                List.of(new OrderItemRequest(TOMATO, TOMATO, 4), new OrderItemRequest(ONION, ONION, 4))),
                CUSTOMER_PHONE).id();
        flow.confirm(id, STAFF_PHONE);
        return id;
    }

    private static PackRequest packed(String tomatoKg, String onionKg) {
        return new PackRequest(List.of(
                new PackRequest.Line(TOMATO, new BigDecimal(tomatoKg)),
                new PackRequest.Line(ONION, new BigDecimal(onionKg))));
    }

    private void assertStock(String tomatoKg, String onionKg) {
        assertEquals(0, new BigDecimal(tomatoKg).compareTo(inventory.currentStock(TOMATO)), "tomato stock");
        assertEquals(0, new BigDecimal(onionKg).compareTo(inventory.currentStock(ONION)), "onion stock");
    }

    private static String status(Long orderId) throws Exception {
        try (Connection c = connect(); Statement s = c.createStatement();
                ResultSet r = s.executeQuery("SELECT status FROM orders WHERE id = " + orderId)) {
            assertTrue(r.next());
            return r.getString(1);
        }
    }

    /** Starts both actions together and reports how many succeeded; the loser must fail cleanly. */
    private static int race(Callable<?> first, Callable<?> second) throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(2);
        CountDownLatch go = new CountDownLatch(1);
        try {
            List<Future<Boolean>> results = new ArrayList<>();
            for (Callable<?> action : List.of(first, second)) {
                results.add(pool.submit(() -> {
                    go.await();
                    try {
                        action.call();
                        return true;
                    } catch (InvalidOrderStateException e) {
                        return false;
                    }
                }));
            }
            go.countDown();
            int succeeded = 0;
            for (Future<Boolean> result : results) {
                if (result.get()) succeeded++;
            }
            return succeeded;
        } finally {
            pool.shutdownNow();
        }
    }

    @Test
    void packingAdjustsStockAndOwnerCancelReturnsWhatWasPacked() throws Exception {
        Long id = confirmedOrder();
        assertStock("16", "16");

        var result = flow.pack(id, packed("3.500", "4.200"), STAFF_PHONE);

        assertStock("16.5", "15.8");
        // 7.7 kg at Rs 40; the free-delivery threshold was met when the order was placed
        assertEquals(0, new BigDecimal("308.00").compareTo(result.finalTotal()));

        flow.cancelByStaff(id, "Customer refused", STAFF_PHONE, true);
        assertEquals("CANCELLED", status(id));
        assertStock("20", "20");
    }

    @Test
    void rejectedPackLeavesStockAndStatusUntouched() throws Exception {
        Long id = confirmedOrder();

        // The tomato line is processed (and written) before the onion line is rejected.
        assertThrows(BadRequestException.class, () -> flow.pack(id, packed("3.000", "9.000"), STAFF_PHONE));

        assertEquals("CONFIRMED", status(id));
        assertStock("16", "16");
    }

    @Test
    void simultaneousCancelsReturnStockOnce() throws Exception {
        Long id = confirmedOrder();

        int succeeded = race(
                () -> flow.cancelByStaff(id, "Out of area", STAFF_PHONE, false),
                () -> flow.cancelByCustomer(id, "Changed my mind", CUSTOMER_PHONE));

        assertEquals(1, succeeded);
        assertStock("20", "20");
    }

    @Test
    void packingAndCancellingAtOnceNeverDoubleCountsStock() throws Exception {
        for (int round = 0; round < 5; round++) {
            seed();
            Long id = confirmedOrder();

            int succeeded = race(
                    () -> flow.pack(id, packed("3.500", "4.000"), STAFF_PHONE),
                    () -> flow.cancelByStaff(id, "Out of area", STAFF_PHONE, false));

            assertEquals(1, succeeded);
            if ("PACKED".equals(status(id))) {
                assertStock("16.5", "16");
            } else {
                assertEquals("CANCELLED", status(id));
                assertStock("20", "20");
            }
        }
    }
}
