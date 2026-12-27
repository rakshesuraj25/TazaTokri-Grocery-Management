package com.tazatokri;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.math.BigDecimal;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.Statement;
import java.time.LocalDateTime;
import java.util.ArrayList;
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
import com.tazatokri.common.DuplicateResourceException;
import com.tazatokri.common.InvalidOrderStateException;
import com.tazatokri.complaint.ComplaintResponse;
import com.tazatokri.complaint.ComplaintService;
import com.tazatokri.complaint.OrderComplaint;
import com.tazatokri.inventory.InventoryService;
import com.tazatokri.order.OrderFlowService;
import com.tazatokri.order.OrderItemRequest;
import com.tazatokri.order.OrderPaymentMethod;
import com.tazatokri.order.OrderService;
import com.tazatokri.order.PackRequest;
import com.tazatokri.order.PlaceOrderRequest;
import com.tazatokri.payment.PaymentRepository;

/**
 * Complaint flow against real MySQL: the V17 schema, the 24-hour window, one complaint per order,
 * refund caps, and how each payment type is refunded. Same isolated database as Phase 6A.3.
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
    "spring.jpa.hibernate.ddl-auto=validate",
    "app.storage.provider=DATABASE",
    "app.storage.local-dir=${java.io.tmpdir}/tazatokri-complaint-test",
    "app.jwt.secret=test-isolated-jwt-secret-for-tests-only-must-be-32bytes-long",
    "app.jwt.expiration-minutes=60",
    "app.bootstrap.owner-password=TestOwner@123"
})
class Phase6a5ComplaintRealMySqlTest {

    private static final String JDBC_URL = "jdbc:mysql://localhost:3307/tazatokri_phase6a3_test"
            + "?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=Asia/Kolkata";
    private static final long CUSTOMER = 99980L, STAFF = 99981L, CATEGORY = 99980L, ADDRESS = 99980L;
    private static final long TOMATO = 99980L, ONION = 99981L;
    private static final String CUSTOMER_PHONE = "9000099980", STAFF_PHONE = "9000099981";
    private static final byte[] PNG = { (byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 1, 2, 3, 4 };

    @Autowired OrderService orders;
    @Autowired OrderFlowService flow;
    @Autowired InventoryService inventory;
    @Autowired ComplaintService complaints;
    @Autowired PaymentRepository payments;

    private static Connection connect() throws Exception {
        return DriverManager.getConnection(JDBC_URL, "tazatokri_test", "tazatokri_test_pass");
    }

    private static void sql(String... statements) throws Exception {
        try (Connection c = connect(); Statement s = c.createStatement()) {
            for (String st : statements) s.executeUpdate(st);
        }
    }

    private static String one(String query) throws Exception {
        try (Connection c = connect(); Statement s = c.createStatement(); ResultSet r = s.executeQuery(query)) {
            return r.next() ? r.getString(1) : null;
        }
    }

    @BeforeEach
    void seed() throws Exception {
        String vegs = "(" + TOMATO + "," + ONION + ")";
        // this customer's orders plus any other order holding the test vegetables (UNION keeps MySQL
        // from rejecting a delete that reads the same table)
        String mine = "(SELECT id FROM (SELECT id FROM orders WHERE customer_id = " + CUSTOMER
                + " UNION SELECT order_id FROM order_items WHERE vegetable_id IN " + vegs + ") test_orders)";
        List<String> st = new ArrayList<>();
        st.add("DELETE FROM order_complaint_items WHERE complaint_id IN (SELECT id FROM order_complaints WHERE order_id IN " + mine + ")");
        st.add("DELETE FROM order_complaints WHERE order_id IN " + mine);
        for (String table : List.of("order_status_history", "order_items", "loyalty_transactions", "promo_redemptions",
                "notification_logs", "delivery_attempts", "payments")) {
            st.add("DELETE FROM " + table + " WHERE order_id IN " + mine);
        }
        st.add("DELETE FROM orders WHERE id IN " + mine);
        for (String table : List.of("stock_movements", "vegetable_units", "vegetable_prices")) {
            st.add("DELETE FROM " + table + " WHERE vegetable_id IN " + vegs);
        }
        st.add("DELETE FROM vegetables WHERE id IN " + vegs);
        st.add("DELETE FROM addresses WHERE id = " + ADDRESS);
        st.add("DELETE FROM user_roles WHERE user_id IN (" + CUSTOMER + "," + STAFF + ")");
        st.add("DELETE FROM users WHERE id IN (" + CUSTOMER + "," + STAFF + ")");
        st.add("INSERT INTO users (id, phone, full_name, password_hash, active, created_at) VALUES (" + CUSTOMER + ",'"
                + CUSTOMER_PHONE + "','Complaint Customer','x',1,NOW()), (" + STAFF + ",'" + STAFF_PHONE + "','Complaint Staff','x',1,NOW())");
        st.add("INSERT INTO user_roles (user_id, role) VALUES (" + CUSTOMER + ",'CUSTOMER'), (" + STAFF + ",'STAFF')");
        st.add("INSERT INTO addresses (id, user_id, label, line1, pincode, default_address, active, created_at) VALUES ("
                + ADDRESS + "," + CUSTOMER + ",'Home','Flat 1','411026',1,1,NOW())");
        st.add("INSERT INTO categories (id, name, active) VALUES (" + CATEGORY + ",'Complaint Cat',1) ON DUPLICATE KEY UPDATE active = 1");
        for (long veg : new long[] { TOMATO, ONION }) {
            st.add("INSERT INTO vegetables (id, name_en, name_mr, name_hi, category_id, base_unit, active, available, created_at, updated_at) VALUES ("
                    + veg + ",'Complaint " + veg + "','x" + veg + "','y" + veg + "'," + CATEGORY + ",'KG',1,1,NOW(),NOW())");
            st.add("INSERT INTO vegetable_units (id, vegetable_id, label, quantity_in_base_unit, default_option, active) VALUES ("
                    + veg + "," + veg + ",'1 KG',1.000,1,1)");
            st.add("INSERT INTO vegetable_prices (vegetable_id, price_per_unit, source, note, created_by, created_at) VALUES ("
                    + veg + ",40.00,'MANUAL','test'," + STAFF + ",NOW())");
            st.add("INSERT INTO stock_movements (vegetable_id, type, quantity, reference_type, note, created_by, created_at) VALUES ("
                    + veg + ",'PURCHASE',20.000,'PURCHASE','test'," + STAFF + ",NOW())");
        }
        sql(st.toArray(String[]::new));
    }

    /** 4 kg tomato + 4 kg onion at Rs 40, packed, delivered hoursAgo ago and paid by the given method. */
    private Long deliveredOrder(int hoursAgo, String paidBy) throws Exception {
        Long id = orders.place(new PlaceOrderRequest(UUID.randomUUID().toString(), ADDRESS, OrderPaymentMethod.COD,
                List.of(new OrderItemRequest(TOMATO, TOMATO, 4), new OrderItemRequest(ONION, ONION, 4))), CUSTOMER_PHONE).id();
        flow.confirm(id, STAFF_PHONE);
        flow.pack(id, new PackRequest(List.of(new PackRequest.Line(TOMATO, new BigDecimal("4.000")),
                new PackRequest.Line(ONION, new BigDecimal("4.000")))), STAFF_PHONE);
        String finished = "NOW() - INTERVAL " + hoursAgo + " HOUR";
        sql("UPDATE orders SET status = 'DELIVERED', delivery_status = 'DELIVERED' WHERE id = " + id,
            "INSERT INTO delivery_attempts (order_id, delivery_user_id, assigned_by, status, assigned_at, finished_at) VALUES ("
                + id + "," + STAFF + "," + STAFF + ",'DELIVERED'," + finished + "," + finished + ")",
            "INSERT INTO payments (order_id, kind, method, status, amount, created_at, provider_payment_id) VALUES ("
                + id + ",'COLLECTION','" + paidBy + "','SUCCESS',320.00,NOW()," + ("RAZORPAY".equals(paidBy) ? "'pay_test_" + id + "'" : "NULL") + ")");
        return id;
    }

    private ComplaintResponse report(Long orderId, Long... vegetableIds) {
        return complaints.submit(orderId, List.of(vegetableIds), "Tomatoes arrived crushed and leaking", PNG, CUSTOMER_PHONE);
    }

    @Test
    void cashOrderComplaintIsPaidBackByUpiWithinTheReportedAmount() throws Exception {
        Long id = deliveredOrder(2, "CASH");
        String stockBefore = inventory.currentStock(TOMATO).toPlainString();

        ComplaintResponse open = report(id, TOMATO);
        assertEquals(OrderComplaint.Status.OPEN, open.status());
        assertEquals(0, new BigDecimal("160.00").compareTo(open.requestedAmount()));
        assertFalse(open.paidOnline());
        assertEquals(1, open.items().size());
        assertArrayEquals(PNG, complaints.photoForCustomer(id, CUSTOMER_PHONE).bytes());
        assertEquals("DATABASE 1", one("SELECT CONCAT(c.photo_storage_provider, ' ', COUNT(p.storage_key)) FROM order_complaints c "
                + "LEFT JOIN stored_photos p ON p.storage_key = c.photo_storage_key WHERE c.id = " + open.id()
                + " GROUP BY c.photo_storage_provider"), "the photo is in the database, not on the server's disk");

        assertThrows(DuplicateResourceException.class, () -> report(id, ONION));
        Long cid = open.id();
        assertThrows(BadRequestException.class, () -> complaints.approve(cid, new BigDecimal("161"), "UPI123456", null, STAFF_PHONE),
                "cannot refund more than the reported items");
        assertThrows(BadRequestException.class, () -> complaints.approve(cid, new BigDecimal("100"), "", null, STAFF_PHONE),
                "cash orders need the UPI reference");

        ComplaintResponse approved = complaints.approve(cid, new BigDecimal("100"), "UPI123456", "Sorry", STAFF_PHONE);
        assertEquals(OrderComplaint.RefundMethod.UPI_MANUAL, approved.refundMethod());
        assertEquals("REFUND UPI_QR SUCCESS 100.00 UPI123456", one("SELECT CONCAT_WS(' ', kind, method, status, amount, reference) "
                + "FROM payments WHERE kind = 'REFUND' AND order_id = " + id));
        assertThrows(InvalidOrderStateException.class, () -> complaints.reject(cid, "Changed mind", STAFF_PHONE));
        assertEquals(stockBefore, inventory.currentStock(TOMATO).toPlainString(), "stock is never changed");
    }

    @Test
    void onlineOrderComplaintIsQueuedForRazorpay() throws Exception {
        Long id = deliveredOrder(5, "RAZORPAY");
        ComplaintResponse open = report(id, TOMATO, ONION);
        assertTrue(open.paidOnline());

        complaints.approve(open.id(), new BigDecimal("320.00"), null, null, STAFF_PHONE);

        assertEquals("REFUND RAZORPAY PENDING 320.00", one("SELECT CONCAT_WS(' ', kind, method, status, amount) "
                + "FROM payments WHERE kind = 'REFUND' AND order_id = " + id));
    }

    @Test
    void refundTotalCountsUpiRefundsOnTheirOwnDayAndLeavesOutQueuedOnes() throws Exception {
        LocalDateTime day = LocalDateTime.of(2031, 3, 5, 0, 0);       // a day no other test uses
        Long id = deliveredOrder(1, "CASH");
        String row = "INSERT INTO payments (order_id, kind, method, status, amount, created_at) VALUES (" + id;
        sql(row + ",'REFUND','UPI_QR','SUCCESS',100.00,'2031-03-05 00:00:00')",
            row + ",'REFUND','RAZORPAY','SUCCESS',40.00,'2031-03-05 23:59:59')",
            row + ",'REFUND','RAZORPAY','PENDING',7.00,'2031-03-05 12:00:00')",
            row + ",'COLLECTION','CASH','SUCCESS',9.00,'2031-03-05 12:00:00')",
            row + ",'REFUND','UPI_QR','SUCCESS',5.00,'2031-03-06 00:00:00')");

        assertEquals(0, new BigDecimal("140.00").compareTo(payments.sumSuccessfulRefundsBetween(day, day.plusDays(1))));
    }

    @Test
    void lateOrUndeliveredReportsAreRefusedAndRejectionNeedsAReason() throws Exception {
        Long late = deliveredOrder(25, "CASH");
        assertThrows(BadRequestException.class, () -> report(late, TOMATO));

        Long id = deliveredOrder(1, "CASH");
        assertThrows(BadRequestException.class, () -> complaints.submit(id, List.of(12345L),
                "Tomatoes arrived crushed", PNG, CUSTOMER_PHONE), "item not in the order");
        assertThrows(BadRequestException.class, () -> complaints.submit(id, List.of(TOMATO), "bad", PNG, CUSTOMER_PHONE));
        assertThrows(BadRequestException.class, () -> complaints.submit(id, List.of(TOMATO),
                "Tomatoes arrived crushed", "not an image at all".getBytes(), CUSTOMER_PHONE));
        Long cid = report(id, TOMATO).id();
        assertThrows(BadRequestException.class, () -> complaints.reject(cid, "", STAFF_PHONE));
        assertEquals(OrderComplaint.Status.REJECTED, complaints.reject(cid, "Photo shows fresh tomatoes", STAFF_PHONE).status());
        assertEquals(1, complaints.list(OrderComplaint.Status.REJECTED).stream().filter(c -> c.orderId().equals(id)).count());
    }

    @Test
    void simultaneousApprovalsRefundOnce() throws Exception {
        Long id = deliveredOrder(1, "CASH");
        Long cid = report(id, TOMATO).id();
        ExecutorService pool = Executors.newFixedThreadPool(2);
        CountDownLatch go = new CountDownLatch(1);
        List<Future<Boolean>> results = new ArrayList<>();
        for (int i = 0; i < 2; i++) {
            results.add(pool.submit(() -> {
                go.await();
                try {
                    complaints.approve(cid, new BigDecimal("160"), "UPI999999", null, STAFF_PHONE);
                    return true;
                } catch (InvalidOrderStateException e) {
                    return false;
                }
            }));
        }
        go.countDown();
        int ok = 0;
        for (Future<Boolean> r : results) if (r.get()) ok++;
        pool.shutdownNow();

        assertEquals(1, ok);
        assertEquals("1", one("SELECT COUNT(*) FROM payments WHERE kind = 'REFUND' AND order_id = " + id));
    }
}
