package com.tazatokri;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.LocalDate;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.jdbc.core.JdbcTemplate;

import com.tazatokri.report.CashClosingService;
import com.tazatokri.report.CashClosingService.CloseDayRequest;
import com.tazatokri.report.CashClosingService.DailyCashTallyResponse;

/**
 * B6: a saved cash closing must still be there after the backend restarts.
 *
 * Starts the whole application, closes a day, shuts the application down completely,
 * then starts a brand-new application on the same database and reads the closing back.
 * Uses the same isolated real MySQL database as Phase 6A.3 (provided by CI), never the live one.
 */
class Phase6a8CashClosingRestartRealMySqlTest {

    private static final LocalDate DAY = LocalDate.of(2001, 3, 4);   // a day with no test sales
    private static final String OWNER = "9999999999";

    // Command-line style arguments win over src/test/resources/application.properties.
    private static final String[] ARGS = {
        "--spring.datasource.url=jdbc:mysql://localhost:3307/tazatokri_phase6a3_test?createDatabaseIfNotExist=true&useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=Asia/Kolkata",
        "--spring.datasource.username=tazatokri_test",
        "--spring.datasource.password=tazatokri_test_pass",
        "--spring.flyway.enabled=true",
        "--spring.flyway.user=tazatokri_test",
        "--spring.flyway.password=tazatokri_test_pass",
        "--spring.flyway.baseline-on-migrate=false",
        "--spring.jpa.hibernate.ddl-auto=validate",
        "--server.port=0",
        "--app.storage.local-dir=${java.io.tmpdir}/tazatokri-complaint-test",
        "--app.jwt.secret=test-isolated-jwt-secret-for-tests-only-must-be-32bytes-long",
        "--app.jwt.expiration-minutes=60",
        "--app.bootstrap.owner-password=TestOwner@123"
    };

    private ConfigurableApplicationContext app;

    private static ConfigurableApplicationContext start() {
        return new SpringApplicationBuilder(TazatokriBackendApplication.class).run(ARGS);
    }

    private static void deleteTestDays(ConfigurableApplicationContext ctx) {
        ctx.getBean(JdbcTemplate.class).update(
                "DELETE FROM cash_closings WHERE closing_date BETWEEN ? AND ?", DAY, DAY.plusDays(1));
    }

    @AfterEach
    void cleanUp() {
        if (app != null && app.isActive()) {
            deleteTestDays(app);
            app.close();
        }
    }

    @Test
    void closingIsStillThereAfterTheBackendRestarts() {
        // First run of the backend: the owner closes the day.
        app = start();
        deleteTestDays(app);
        DailyCashTallyResponse saved = app.getBean(CashClosingService.class).closeDay(
                new CloseDayRequest(DAY, new BigDecimal("500"), new BigDecimal("120.50"), "बर्फ",
                        new BigDecimal("370.00"), "practice day"),
                OWNER);
        assertEquals("CLOSED", saved.status());

        // Restart: shut the whole application down, so nothing held in memory survives.
        app.close();
        assertTrue(!app.isActive(), "first application must be fully stopped");

        // Second run of the backend on the same database.
        app = start();
        CashClosingService afterRestart = app.getBean(CashClosingService.class);

        DailyCashTallyResponse read = afterRestart.getTally(DAY);
        assertEquals("CLOSED", read.status(), "closing must survive the restart");
        assertEquals(new BigDecimal("500.00"), read.openingCash());
        assertEquals(new BigDecimal("120.50"), read.cashExpenses());
        assertEquals("बर्फ", read.expenseNote());
        assertEquals(new BigDecimal("379.50"), read.expectedCash());
        assertEquals(new BigDecimal("370.00"), read.actualCashCounted());
        assertEquals(new BigDecimal("-9.50"), read.difference());
        assertEquals("practice day", read.note());
        assertEquals(OWNER, read.closedBy());
        // MySQL may round sub-microsecond digits, so compare the time to within a millisecond.
        assertTrue(Math.abs(Duration.between(saved.closedAt(), read.closedAt()).toMillis()) < 1,
                "closing time must be the stored one");

        assertTrue(afterRestart.history().stream().anyMatch(r -> r.date().equals(DAY)),
                "closing must be in Cash Closing history after the restart");
        assertEquals(new BigDecimal("370.00"), afterRestart.getTally(DAY.plusDays(1)).suggestedOpeningCash(),
                "next day's opening cash must still come from the closing");
    }
}
