package com.tazatokri.order;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.tazatokri.delivery.DeliveryRules;

/**
 * Allocates atomic, monotonically increasing daily order tokens per business date (Asia/Kolkata)
 * and branch without reusing tokens from cancelled or failed orders.
 */
@Service
public class DailyOrderTokenService {

    public static final String DEFAULT_BRANCH = "DEFAULT";

    private final DailyOrderCounterRepository counters;
    private final Clock clock;

    @Autowired
    public DailyOrderTokenService(DailyOrderCounterRepository counters, Clock clock) {
        this.counters = counters;
        this.clock = clock != null ? clock : Clock.system(DeliveryRules.IST);
    }

    public DailyOrderTokenService(DailyOrderCounterRepository counters) {
        this(counters, Clock.system(DeliveryRules.IST));
    }

    @Transactional
    public void allocateAndAssign(CustomerOrder order) {
        Clock istClock = clock.withZone(DeliveryRules.IST);
        LocalDate businessDate = LocalDate.now(istClock);
        LocalDateTime nowIst = LocalDateTime.now(istClock);
        String branch = normalizeBranch(order.getBranchCode());
        String businessDateIso = businessDate.toString();

        // ON DUPLICATE KEY UPDATE acquires an exclusive X-lock directly (unlike INSERT IGNORE's shared S-lock),
        // avoiding S-to-X lock-upgrade deadlocks while keeping everything in a single transaction & JDBC connection.
        // Pass ISO YYYY-MM-DD String so JDBC serverTimezone conversion never shifts the DATE column across UTC/IST JVMs.
        counters.ensureCounterRow(businessDateIso, branch, nowIst);
        DailyOrderCounter counter = counters.lockCounter(businessDateIso, branch)
                .orElseThrow(() -> new IllegalStateException(
                        "Failed to lock daily order counter for " + businessDate + " / " + branch));

        int nextNumber = counter.getLastTokenNumber() + 1;
        int updated = counters.updateTokenNumber(businessDateIso, branch, nextNumber, nowIst);
        if (updated != 1) {
            throw new IllegalStateException(
                    "Failed to update daily order counter for " + businessDate + " / " + branch);
        }

        order.setTokenDate(businessDate);
        order.setBranchCode(branch);
        order.setTokenNumber(nextNumber);
        order.setDailyToken(formatToken(nextNumber));
    }

    public LocalDate currentBusinessDate() {
        return LocalDate.now(clock.withZone(DeliveryRules.IST));
    }

    public static String formatToken(int tokenNumber) {
        return String.format("%03d", tokenNumber);
    }

    public static String normalizeBranch(String branchCode) {
        if (branchCode == null || branchCode.isBlank()) {
            return DEFAULT_BRANCH;
        }
        return branchCode.trim().toUpperCase(java.util.Locale.ROOT);
    }

    public static String normalizeTokenSearch(String rawToken) {
        if (rawToken == null) {
            return null;
        }
        String cleaned = rawToken.trim();
        if (cleaned.startsWith("#")) {
            cleaned = cleaned.substring(1).trim();
        }
        if (cleaned.isEmpty()) {
            return null;
        }
        if (cleaned.chars().allMatch(Character::isDigit)) {
            try {
                int parsed = Integer.parseInt(cleaned);
                return parsed > 0 ? formatToken(parsed) : cleaned;
            } catch (NumberFormatException ignored) {
                return cleaned;
            }
        }
        return cleaned;
    }
}
