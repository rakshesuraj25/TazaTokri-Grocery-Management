package com.tazatokri;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.math.BigDecimal;
import java.time.LocalDate;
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
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.TestPropertySource;

import com.tazatokri.common.BadRequestException;
import com.tazatokri.inventory.InventoryService;
import com.tazatokri.report.CashClosingService;
import com.tazatokri.sales.SaleItemRequest;
import com.tazatokri.sales.SalePaymentMethod;
import com.tazatokri.sales.SaleRequest;
import com.tazatokri.sales.SaleService;
import com.tazatokri.sales.SaleStatus;

/** Cancelling a shop bill in real MySQL: the V19 columns, stock back once, cash tally corrected. */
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
    "app.storage.local-dir=${java.io.tmpdir}/tazatokri-complaint-test",
    "app.jwt.secret=test-isolated-jwt-secret-for-tests-only-must-be-32bytes-long",
    "app.jwt.expiration-minutes=60",
    "app.bootstrap.owner-password=TestOwner@123"
})
class Phase6a7SaleCancelRealMySqlTest {

    private static final long STAFF = 99960L, CATEGORY = 99960L, TOMATO = 99960L;
    private static final String STAFF_PHONE = "9000099960", OWNER = "9999999999";

    @Autowired SaleService sales;
    @Autowired InventoryService inventory;
    @Autowired CashClosingService closing;
    @Autowired JdbcTemplate jdbc;

    /** Tomato at Rs 40/kg with 20 kg in stock, and today not closed yet. */
    @BeforeEach
    void seed() {
        jdbc.update("DELETE FROM cash_closings WHERE closing_date = ?", LocalDate.now());
        jdbc.update("DELETE FROM sale_items WHERE vegetable_id = ?", TOMATO);
        jdbc.update("DELETE FROM sales WHERE created_by = ?", STAFF);
        jdbc.update("DELETE FROM stock_movements WHERE vegetable_id = ?", TOMATO);
        jdbc.update("DELETE FROM vegetable_prices WHERE vegetable_id = ?", TOMATO);
        jdbc.update("DELETE FROM vegetables WHERE id = ?", TOMATO);
        jdbc.update("DELETE FROM user_roles WHERE user_id = ?", STAFF);
        jdbc.update("DELETE FROM users WHERE id = ?", STAFF);

        jdbc.update("INSERT INTO users (id, phone, full_name, password_hash, active, created_at) "
                + "VALUES (?, ?, 'Cancel Test Staff', 'x', 1, NOW())", STAFF, STAFF_PHONE);
        jdbc.update("INSERT INTO user_roles (user_id, role) VALUES (?, 'STAFF')", STAFF);
        jdbc.update("INSERT INTO categories (id, name, active) VALUES (?, 'Cancel Test Category', 1) "
                + "ON DUPLICATE KEY UPDATE active = 1", CATEGORY);
        jdbc.update("INSERT INTO vegetables (id, name_en, name_mr, name_hi, category_id, base_unit, active, available, "
                + "created_at, updated_at) VALUES (?, 'Cancel Test Tomato', 'x', 'y', ?, 'KG', 1, 1, NOW(), NOW())",
                TOMATO, CATEGORY);
        jdbc.update("INSERT INTO vegetable_prices (vegetable_id, price_per_unit, source, note, created_by, created_at) "
                + "VALUES (?, 40.00, 'MANUAL', 'test', ?, NOW())", TOMATO, STAFF);
        jdbc.update("INSERT INTO stock_movements (vegetable_id, type, quantity, reference_type, note, created_by, created_at) "
                + "VALUES (?, 'PURCHASE', 20.000, 'PURCHASE', 'test', ?, NOW())", TOMATO, STAFF);
    }

    private Long sellFiveKg() {
        return sales.create(new SaleRequest(UUID.randomUUID().toString(), SalePaymentMethod.CASH,
                List.of(new SaleItemRequest(TOMATO, new BigDecimal("5")))), STAFF_PHONE).id();
    }

    private BigDecimal cashSalesToday() {
        return closing.getTally(LocalDate.now()).shopCashSales();
    }

    private BigDecimal stock() {
        return inventory.currentStock(TOMATO).stripTrailingZeros();
    }

    @Test
    void cancelReturnsStockAndRemovesTheBillFromTheCashTally() {
        BigDecimal before = cashSalesToday();
        Long id = sellFiveKg();
        assertEquals(0, new BigDecimal("15").compareTo(stock()));
        assertEquals(0, before.add(new BigDecimal("200")).compareTo(cashSalesToday()));

        var cancelled = sales.cancel(id, "typed 5 kg instead of 0.5 kg", OWNER);

        assertEquals(SaleStatus.CANCELLED, cancelled.status());
        assertEquals(0, new BigDecimal("20").compareTo(stock()));
        assertEquals(0, before.compareTo(cashSalesToday()), "cash tally no longer counts the bill");
        assertEquals("CANCELLED typed 5 kg instead of 0.5 kg", jdbc.queryForObject(
                "SELECT CONCAT_WS(' ', status, cancel_reason) FROM sales WHERE id = ?", String.class, id));
        assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM stock_movements WHERE vegetable_id = ? "
                + "AND type = 'SHOP_SALE_CANCEL_RETURN' AND reference_id = ?", Integer.class, TOMATO, id));
        assertEquals(1, sales.listForDate(LocalDate.now()).stream().filter(s -> s.id().equals(id)).count(),
                "the cancelled bill stays on record");
    }

    @Test
    void twoOwnersCancellingAtOnceReturnStockOnce() throws Exception {
        Long id = sellFiveKg();
        ExecutorService pool = Executors.newFixedThreadPool(2);
        CountDownLatch go = new CountDownLatch(1);
        List<Future<Boolean>> results = new ArrayList<>();
        for (int i = 0; i < 2; i++) {
            results.add(pool.submit(() -> {
                go.await();
                try {
                    sales.cancel(id, "wrong bill", OWNER);
                    return true;
                } catch (BadRequestException e) {
                    return false;
                }
            }));
        }
        go.countDown();
        int ok = 0;
        for (Future<Boolean> r : results) if (r.get()) ok++;
        pool.shutdownNow();

        assertEquals(1, ok);
        assertEquals(0, new BigDecimal("20").compareTo(stock()));
    }

    @Test
    void closedDayCannotBeChanged() {
        Long id = sellFiveKg();
        jdbc.update("INSERT INTO cash_closings (closing_date, opening_cash, shop_cash_sales, cod_cash_settled, "
                + "cash_expenses, cash_refunds, expected_cash, actual_cash_counted, difference, closed_by, closed_at) "
                + "VALUES (?, 0, 0, 0, 0, 0, 0, 0, 0, ?, NOW())", LocalDate.now(), OWNER);

        assertThrows(BadRequestException.class, () -> sales.cancel(id, "too late", OWNER));
        assertEquals(0, new BigDecimal("15").compareTo(stock()));
        jdbc.update("DELETE FROM cash_closings WHERE closing_date = ?", LocalDate.now());
    }
}
