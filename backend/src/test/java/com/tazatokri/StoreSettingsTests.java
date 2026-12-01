package com.tazatokri;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.lang.reflect.Proxy;
import java.math.BigDecimal;
import java.nio.file.Path;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicLong;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.security.access.prepost.PreAuthorize;

import com.tazatokri.common.BadRequestException;
import com.tazatokri.delivery.DeliveryRules;
import com.tazatokri.delivery.DeliveryServiceabilityState;
import com.tazatokri.delivery.DeliveryServiceabilityStateRepository;
import com.tazatokri.delivery.DeliveryServiceablePincode;
import com.tazatokri.delivery.DeliveryServiceablePincodeRepository;
import com.tazatokri.delivery.DeliveryServiceablePincodeService;
import com.tazatokri.delivery.StoreSettingsController;

class StoreSettingsTests {

    @TempDir
    Path tempDir;

    @Test
    void ownerEndpointsEnforceOwnerRoleAnnotation() throws Exception {
        var getMethod = StoreSettingsController.class.getMethod("getOwnerSettings");
        var putMethod = StoreSettingsController.class.getMethod(
                "updateOwnerSettings", StoreSettingsController.UpdateStoreSettingsRequest.class);

        PreAuthorize getAuth = getMethod.getAnnotation(PreAuthorize.class);
        PreAuthorize putAuth = putMethod.getAnnotation(PreAuthorize.class);
        assertNotNull(getAuth);
        assertNotNull(putAuth);
        assertEquals("hasRole('OWNER')", getAuth.value());
        assertEquals("hasRole('OWNER')", putAuth.value());
    }

    @Test
    void validatesPincodesDuplicatesAmountsAndCutoffTime() {
        DeliveryRules rules = new DeliveryRules(
                List.of("411026", "411039"),
                new BigDecimal("150"),
                new BigDecimal("30"),
                new BigDecimal("300"),
                "18:00");

        // Invalid PIN formats
        assertThrows(BadRequestException.class, () ->
                rules.updateSettings(List.of("41102"), new BigDecimal("150"), new BigDecimal("30"), new BigDecimal("300"), "18:00", true));
        assertThrows(BadRequestException.class, () ->
                rules.updateSettings(List.of("011026"), new BigDecimal("150"), new BigDecimal("30"), new BigDecimal("300"), "18:00", true));

        // Duplicate PIN
        assertThrows(BadRequestException.class, () ->
                rules.updateSettings(List.of("411026", "411026"), new BigDecimal("150"), new BigDecimal("30"), new BigDecimal("300"), "18:00", true));

        // Null PIN list rejected; intentionally empty PIN list is allowed
        assertThrows(BadRequestException.class, () ->
                rules.updateSettings(null, new BigDecimal("150"), new BigDecimal("30"), new BigDecimal("300"), "18:00", true));
        var emptySnap = rules.updateSettings(List.of(), new BigDecimal("150"), new BigDecimal("30"), new BigDecimal("300"), "18:00", true);
        assertTrue(emptySnap.pincodes().isEmpty());
        // Nationwide serviceability remains active for valid Indian PINs regardless of Owner PIN list
        assertTrue(rules.isServiceable("411026"));
        assertTrue(rules.isServiceable("110001"));
        assertFalse(rules.isServiceable("12345"));
        assertFalse(rules.isServiceable("011039"));

        // Negative amounts
        assertThrows(BadRequestException.class, () ->
                rules.updateSettings(List.of("411026"), new BigDecimal("-1"), new BigDecimal("30"), new BigDecimal("300"), "18:00", true));
        assertThrows(BadRequestException.class, () ->
                rules.updateSettings(List.of("411026"), new BigDecimal("150"), new BigDecimal("-5"), new BigDecimal("300"), "18:00", true));
        assertThrows(BadRequestException.class, () ->
                rules.updateSettings(List.of("411026"), new BigDecimal("150"), new BigDecimal("30"), new BigDecimal("-10"), "18:00", true));

        // Invalid cutoff time
        assertThrows(BadRequestException.class, () ->
                rules.updateSettings(List.of("411026"), new BigDecimal("150"), new BigDecimal("30"), new BigDecimal("300"), "25:99", true));
    }

    @Test
    void updatesAndPersistsSettingsAcrossReload() {
        Path file = tempDir.resolve("store-settings.properties");
        DeliveryRules rules = new DeliveryRules(
                List.of("411026", "411039"),
                new BigDecimal("150"),
                new BigDecimal("30"),
                new BigDecimal("300"),
                "18:00",
                file.toString());

        StoreSettingsController controller = new StoreSettingsController(rules);
        var updated = controller.updateOwnerSettings(new StoreSettingsController.UpdateStoreSettingsRequest(
                List.of("411026", "411057"),
                new BigDecimal("200"),
                new BigDecimal("25"),
                new BigDecimal("400"),
                "19:30",
                false));

        assertEquals(List.of("411026", "411057"), updated.pincodes());
        assertEquals(new BigDecimal("200"), updated.minOrder());
        assertEquals(new BigDecimal("25"), updated.deliveryFee());
        assertEquals(new BigDecimal("400"), updated.freeDeliveryAbove());
        assertEquals("19:30", updated.cutoffTime());
        assertFalse(updated.storeOpen());

        // Reload from persisted file
        DeliveryRules reloaded = new DeliveryRules(
                List.of("411026", "411039"),
                new BigDecimal("150"),
                new BigDecimal("30"),
                new BigDecimal("300"),
                "18:00",
                file.toString());

        assertTrue(reloaded.isServiceable("411057"));
        assertTrue(reloaded.isServiceable("411039"));
        assertTrue(reloaded.isServiceable("110001"));
        assertEquals(new BigDecimal("200"), reloaded.minOrder());
        assertEquals(new BigDecimal("25"), reloaded.feeFor(new BigDecimal("250")));
        assertEquals(BigDecimal.ZERO, reloaded.feeFor(new BigDecimal("400")));
        assertEquals(LocalDate.of(2026, 11, 21),
                reloaded.deliveryDateFor(LocalDateTime.of(2026, 11, 21, 19, 0)));
        assertFalse(reloaded.isStoreOpen());
    }

    @Test
    void persistsServiceablePincodesAndEmptyStateAcrossRestartAndHandlesDbOutages() {
        List<DeliveryServiceablePincode> dbRows = new ArrayList<>();
        java.util.Map<Long, DeliveryServiceabilityState> stateStore = new java.util.HashMap<>();
        AtomicLong seq = new AtomicLong(1);
        AtomicBoolean failReads = new AtomicBoolean(false);
        AtomicBoolean failWrites = new AtomicBoolean(false);

        DeliveryServiceablePincodeRepository repo = (DeliveryServiceablePincodeRepository) Proxy.newProxyInstance(
                DeliveryServiceablePincodeRepository.class.getClassLoader(),
                new Class<?>[] { DeliveryServiceablePincodeRepository.class },
                (p, m, a) -> switch (m.getName()) {
                    case "findAllByOrderByIdAsc" -> {
                        if (failReads.get()) throw new DataAccessResourceFailureException("Simulated DB outage on read");
                        yield List.copyOf(dbRows);
                    }
                    case "saveAll" -> {
                        if (failWrites.get()) throw new DataAccessResourceFailureException("Simulated DB outage on write");
                        @SuppressWarnings("unchecked")
                        Iterable<DeliveryServiceablePincode> items = (Iterable<DeliveryServiceablePincode>) a[0];
                        List<DeliveryServiceablePincode> saved = new ArrayList<>();
                        for (DeliveryServiceablePincode item : items) {
                            try {
                                var f = DeliveryServiceablePincode.class.getDeclaredField("id");
                                f.setAccessible(true);
                                f.set(item, seq.getAndIncrement());
                            } catch (ReflectiveOperationException ex) {
                                throw new IllegalStateException(ex);
                            }
                            dbRows.add(item);
                            saved.add(item);
                        }
                        yield saved;
                    }
                    case "deleteAllInBatch" -> {
                        if (failWrites.get()) throw new DataAccessResourceFailureException("Simulated DB outage on delete");
                        @SuppressWarnings("unchecked")
                        Iterable<DeliveryServiceablePincode> items = (Iterable<DeliveryServiceablePincode>) a[0];
                        for (DeliveryServiceablePincode item : items) {
                            dbRows.removeIf(r -> r.getPincode().equals(item.getPincode()));
                        }
                        yield null;
                    }
                    default -> throw new UnsupportedOperationException("Repo." + m.getName());
                });

        DeliveryServiceabilityStateRepository stateRepo = (DeliveryServiceabilityStateRepository) Proxy.newProxyInstance(
                DeliveryServiceabilityStateRepository.class.getClassLoader(),
                new Class<?>[] { DeliveryServiceabilityStateRepository.class },
                (p, m, a) -> switch (m.getName()) {
                    case "findById" -> {
                        if (failReads.get()) throw new DataAccessResourceFailureException("Simulated DB outage on state read");
                        yield java.util.Optional.ofNullable(stateStore.get(a[0]));
                    }
                    case "save" -> {
                        if (failWrites.get()) throw new DataAccessResourceFailureException("Simulated DB outage on state write");
                        DeliveryServiceabilityState s = (DeliveryServiceabilityState) a[0];
                        stateStore.put(s.getId(), s);
                        yield s;
                    }
                    default -> throw new UnsupportedOperationException("StateRepo." + m.getName());
                });

        DeliveryServiceablePincodeService service = new DeliveryServiceablePincodeService(repo, stateRepo);

        // DB outage during startup fails fast instead of silently falling back to defaults
        failReads.set(true);
        assertThrows(DataAccessResourceFailureException.class, () -> new DeliveryRules(
                List.of("411026", "411039"),
                new BigDecimal("150"),
                new BigDecimal("30"),
                new BigDecimal("300"),
                "18:00",
                "",
                Clock.system(DeliveryRules.IST),
                service));
        failReads.set(false);

        // Startup 1: uninitialized DB seeds default 411026, 411039 and marks initialized
        DeliveryRules rules = new DeliveryRules(
                List.of("411026", "411039"),
                new BigDecimal("150"),
                new BigDecimal("30"),
                new BigDecimal("300"),
                "18:00",
                "",
                Clock.system(DeliveryRules.IST),
                service);

        assertTrue(rules.isServiceable("411026"));
        assertTrue(rules.isServiceable("411039"));
        assertEquals(2, dbRows.size());
        assertTrue(stateStore.get(1L).isInitialized());

        // Owner adds 411057 and removes 411039
        StoreSettingsController controller = new StoreSettingsController(rules);
        controller.updateOwnerSettings(new StoreSettingsController.UpdateStoreSettingsRequest(
                List.of("411026", "411057"),
                new BigDecimal("150"),
                new BigDecimal("30"),
                new BigDecimal("300"),
                "18:00",
                true));

        // Simulated DB outage during update keeps previous snapshot intact
        failWrites.set(true);
        assertThrows(DataAccessResourceFailureException.class, () ->
                controller.updateOwnerSettings(new StoreSettingsController.UpdateStoreSettingsRequest(
                        List.of("411001"),
                        new BigDecimal("150"),
                        new BigDecimal("30"),
                        new BigDecimal("300"),
                        "18:00",
                        true)));
        assertTrue(rules.isServiceable("411057"));
        assertTrue(rules.isServiceable("411001"));
        failWrites.set(false);

        // Recovery after DB connectivity returns: Owner intentionally clears ALL PIN codes (empty list)
        var cleared = controller.updateOwnerSettings(new StoreSettingsController.UpdateStoreSettingsRequest(
                List.of(),
                new BigDecimal("150"),
                new BigDecimal("30"),
                new BigDecimal("300"),
                "18:00",
                true));
        assertTrue(cleared.pincodes().isEmpty());
        assertEquals(0, dbRows.size());

        // Simulated container/application restart with NO settings file and default config:
        // intentionally empty PIN list MUST remain empty and NOT re-seed 411026 / 411039!
        DeliveryRules restartedEmpty = new DeliveryRules(
                List.of("411026", "411039"),
                new BigDecimal("150"),
                new BigDecimal("30"),
                new BigDecimal("300"),
                "18:00",
                "",
                Clock.system(DeliveryRules.IST),
                service);

        assertTrue(restartedEmpty.getSnapshot().pincodes().isEmpty());
        assertTrue(restartedEmpty.isServiceable("411026"));
        assertTrue(restartedEmpty.isServiceable("411039"));
        assertEquals(0, dbRows.size());
    }
}
