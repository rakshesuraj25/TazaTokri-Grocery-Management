package com.tazatokri;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.lang.reflect.Proxy;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalTime;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicReference;

import org.junit.jupiter.api.Test;

import com.tazatokri.delivery.DeliveryRules;
import com.tazatokri.delivery.StoreSettings;
import com.tazatokri.delivery.StoreSettingsRepository;

/** Owner settings must survive a restart (a new DeliveryRules over the same database). */
class StoreSettingsPersistenceTests {

    private static StoreSettingsRepository repo(AtomicReference<StoreSettings> row, RuntimeException saveFailure) {
        return (StoreSettingsRepository) Proxy.newProxyInstance(
                StoreSettingsRepository.class.getClassLoader(),
                new Class<?>[] { StoreSettingsRepository.class },
                (proxy, m, a) -> switch (m.getName()) {
                    case "findById" -> Optional.ofNullable(row.get());
                    case "save" -> {
                        if (saveFailure != null) throw saveFailure;
                        row.set((StoreSettings) a[0]);
                        yield a[0];
                    }
                    default -> throw new UnsupportedOperationException(m.getName());
                });
    }

    /** Starts the rules the way a fresh process would, from configured defaults plus the database. */
    private static DeliveryRules start(StoreSettingsRepository repository) {
        return new DeliveryRules(List.of("411026"), new BigDecimal("150"), new BigDecimal("30"),
                new BigDecimal("300"), "18:00", "", Clock.systemUTC(), null, repository);
    }

    @Test
    void ownerSettingsSurviveARestart() {
        AtomicReference<StoreSettings> row = new AtomicReference<>();
        DeliveryRules first = start(repo(row, null));
        assertEquals(new BigDecimal("150"), first.minOrder(), "defaults apply before the owner saves");

        first.updateSettings(List.of("411026"), new BigDecimal("200"), new BigDecimal("40"),
                new BigDecimal("500"), "16:30", false);

        var afterRestart = start(repo(row, null)).getSnapshot();
        assertEquals(new BigDecimal("200"), afterRestart.minOrder());
        assertEquals(new BigDecimal("40"), afterRestart.fee());
        assertEquals(LocalTime.of(16, 30), afterRestart.cutoff());
        assertFalse(afterRestart.storeOpen(), "a closed shop must stay closed");
    }

    @Test
    void failedSaveIsReportedAndLeavesSettingsUnchanged() {
        DeliveryRules rules = start(repo(new AtomicReference<>(), new IllegalStateException("db down")));
        assertThrows(IllegalStateException.class, () -> rules.updateSettings(List.of("411026"),
                new BigDecimal("999"), BigDecimal.ZERO, BigDecimal.ZERO, "10:00", false));
        assertTrue(new BigDecimal("150").compareTo(rules.minOrder()) == 0);
    }
}
