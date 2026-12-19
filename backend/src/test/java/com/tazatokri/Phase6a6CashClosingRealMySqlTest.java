package com.tazatokri;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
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

import com.tazatokri.common.DuplicateResourceException;
import com.tazatokri.report.CashClosingService;
import com.tazatokri.report.CashClosingService.CloseDayRequest;
import com.tazatokri.report.CashClosingService.DailyCashTallyResponse;

/** Cash closings in real MySQL: the V18 table, one closing per day, next day's opening cash. Same isolated database as Phase 6A.3. */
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
class Phase6a6CashClosingRealMySqlTest {

    private static final LocalDate DAY = LocalDate.of(2001, 2, 3);   // a day with no test sales
    private static final String OWNER = "9999999999";

    @Autowired CashClosingService service;
    @Autowired JdbcTemplate jdbc;

    @BeforeEach
    void clean() {
        jdbc.update("DELETE FROM cash_closings WHERE closing_date BETWEEN ? AND ?", DAY, DAY.plusDays(1));
    }

    private static CloseDayRequest counted(String cash) {
        return new CloseDayRequest(DAY, new BigDecimal("500"), new BigDecimal("120.50"), "बर्फ", new BigDecimal(cash), null);
    }

    @Test
    void closingIsStoredAndCarriedToTheNextDay() {
        DailyCashTallyResponse closed = service.closeDay(counted("370.00"), OWNER);
        assertEquals("CLOSED", closed.status());
        assertEquals(new BigDecimal("379.50"), closed.expectedCash());
        assertEquals(new BigDecimal("-9.50"), closed.difference());

        assertEquals("2001-02-03 500.00 120.50 बर्फ 379.50 370.00 -9.50 " + OWNER, jdbc.queryForObject(
                "SELECT CONCAT_WS(' ', closing_date, opening_cash, cash_expenses, expense_note, expected_cash, "
                + "actual_cash_counted, difference, closed_by) FROM cash_closings WHERE closing_date = ?", String.class, DAY));
        assertEquals("CLOSED", service.getTally(DAY).status());
        assertEquals(new BigDecimal("370.00"), service.getTally(DAY.plusDays(1)).suggestedOpeningCash());
        assertTrue(service.history().stream().anyMatch(r -> r.date().equals(DAY)));

        assertThrows(DuplicateResourceException.class, () -> service.closeDay(counted("999.00"), OWNER));
        assertEquals(new BigDecimal("370.00"), service.getTally(DAY).actualCashCounted(), "first closing is kept");
    }

    @Test
    void twoDevicesClosingTogetherSaveOneClosing() throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(2);
        CountDownLatch go = new CountDownLatch(1);
        List<Future<Boolean>> results = new ArrayList<>();
        for (String cash : List.of("370.00", "380.00")) {
            results.add(pool.submit(() -> {
                go.await();
                try {
                    service.closeDay(counted(cash), OWNER);
                    return true;
                } catch (DuplicateResourceException e) {
                    return false;
                }
            }));
        }
        go.countDown();
        int ok = 0;
        for (Future<Boolean> r : results) if (r.get()) ok++;
        pool.shutdownNow();

        assertEquals(1, ok);
        assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM cash_closings WHERE closing_date = ?", Integer.class, DAY));
    }
}
