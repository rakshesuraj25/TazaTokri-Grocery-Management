package com.tazatokri;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.lang.reflect.Proxy;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.atomic.AtomicLong;

import org.junit.jupiter.api.Test;

import com.tazatokri.common.BadRequestException;
import com.tazatokri.delivery.DeliveryRules;
import com.tazatokri.delivery.StoreSettingsController;
import com.tazatokri.user.Address;
import com.tazatokri.user.AddressRepository;
import com.tazatokri.user.AddressRequest;
import com.tazatokri.user.AddressResponse;
import com.tazatokri.user.AddressService;
import com.tazatokri.user.Role;
import com.tazatokri.user.User;
import com.tazatokri.user.UserRepository;

import jakarta.validation.Validation;
import jakarta.validation.Validator;

class AddressServiceabilityTests {

    private final Validator validator = Validation.buildDefaultValidatorFactory().getValidator();

    private static AddressService buildAddressService(
            List<Address> store, DeliveryRules rules, User customer) {
        AtomicLong seq = new AtomicLong(100);
        UserRepository userRepo = (UserRepository) Proxy.newProxyInstance(
                UserRepository.class.getClassLoader(),
                new Class<?>[] { UserRepository.class },
                (p, m, a) -> switch (m.getName()) {
                    case "findByPhone" -> customer.getPhone().equals(a[0]) ? Optional.of(customer) : Optional.empty();
                    default -> throw new UnsupportedOperationException("UserRepository." + m.getName());
                });

        AddressRepository addrRepo = (AddressRepository) Proxy.newProxyInstance(
                AddressRepository.class.getClassLoader(),
                new Class<?>[] { AddressRepository.class },
                (p, m, a) -> switch (m.getName()) {
                    case "existsByUserIdAndActiveTrue" -> store.stream().anyMatch(x -> x.isActive() && customer.getId().equals(x.getUserId()));
                    case "findByUserIdAndActiveTrueOrderByIdDesc" -> store.stream()
                            .filter(x -> x.isActive() && customer.getId().equals(x.getUserId()))
                            .sorted((x, y) -> Long.compare(y.getId(), x.getId()))
                            .toList();
                    case "findByIdAndUserId" -> store.stream()
                            .filter(x -> x.getId().equals(a[0]) && customer.getId().equals(x.getUserId()))
                            .findFirst();
                    case "save" -> {
                        Address entity = (Address) a[0];
                        if (entity.getId() == null) {
                            setId(entity, seq.incrementAndGet());
                            store.add(entity);
                        }
                        yield entity;
                    }
                    default -> throw new UnsupportedOperationException("AddressRepository." + m.getName());
                });

        return new AddressService(addrRepo, userRepo, rules);
    }

    private static User buildCustomer() {
        User u = new User();
        setField(u, "id", 1L);
        u.setFullName("Asha Patil");
        u.setPhone("9876543210");
        u.setRoles(Set.of(Role.CUSTOMER));
        return u;
    }

    private static void setId(Address a, Long id) {
        setField(a, "id", id);
    }

    private static void setField(Object target, String name, Object value) {
        try {
            var f = target.getClass().getDeclaredField(name);
            f.setAccessible(true);
            f.set(target, value);
        } catch (ReflectiveOperationException ex) {
            throw new IllegalStateException(ex);
        }
    }

    @Test
    void acceptsValidIndianPincodesAcrossIndiaEvenWhenUnserviceable() {
        List<Address> store = new ArrayList<>();
        DeliveryRules rules = new DeliveryRules(
                List.of("411026", "411039"),
                new BigDecimal("150"),
                new BigDecimal("30"),
                new BigDecimal("300"),
                "18:00");
        AddressService service = buildAddressService(store, rules, buildCustomer());

        // Existing default serviceable PIN
        AddressResponse pune = service.create("9876543210",
                new AddressRequest("Home", "Wakad Main Road", "Pune", null, "411026"));
        assertTrue(pune.serviceable());
        assertEquals("411026", pune.pincode());

        // Outside the 2 PIN codes (New Delhi, Mumbai, Bengaluru) -> saved successfully, flagged unserviceable
        AddressResponse delhi = service.create("9876543210",
                new AddressRequest("Parents", "Connaught Place", "New Delhi", null, "110001"));
        assertFalse(delhi.serviceable());
        assertEquals("110001", delhi.pincode());

        AddressResponse mumbai = service.create("9876543210",
                new AddressRequest("Office", "Fort", "Mumbai", null, "400001"));
        assertFalse(mumbai.serviceable());

        // Update existing address to another valid Indian PIN
        AddressResponse updated = service.update("9876543210", mumbai.id(),
                new AddressRequest("Office", "Indiranagar", "Bengaluru", null, "560038"));
        assertFalse(updated.serviceable());
        assertEquals("560038", updated.pincode());

        // Default two PINs remain serviceable
        assertTrue(rules.isServiceable("411026"));
        assertTrue(rules.isServiceable("411039"));
    }

    @Test
    void rejectsInvalidIncompleteAndZeroPrefixedPincodes() {
        List<Address> store = new ArrayList<>();
        DeliveryRules rules = new DeliveryRules(
                List.of("411026", "411039"),
                new BigDecimal("150"),
                new BigDecimal("30"),
                new BigDecimal("300"),
                "18:00");
        AddressService service = buildAddressService(store, rules, buildCustomer());

        for (String badPin : List.of("011026", "4110", "4110261", "4110AB", "   ")) {
            AddressRequest req = new AddressRequest("Home", "Line 1", null, null, badPin);
            assertFalse(validator.validate(req).isEmpty(), "Bean validation should reject: " + badPin);
            assertThrows(BadRequestException.class, () -> service.create("9876543210", req));
        }
    }

    @Test
    void ownerCanAddAndRemoveServiceablePincodesWithoutRedeploy() {
        List<Address> store = new ArrayList<>();
        DeliveryRules rules = new DeliveryRules(
                List.of("411026", "411039"),
                new BigDecimal("150"),
                new BigDecimal("30"),
                new BigDecimal("300"),
                "18:00");
        AddressService addressService = buildAddressService(store, rules, buildCustomer());
        StoreSettingsController settingsController = new StoreSettingsController(rules);

        AddressResponse saved = addressService.create("9876543210",
                new AddressRequest("Pune West", "Baner Road", null, null, "411045"));
        assertFalse(saved.serviceable());

        // Owner adds 411045 to serviceable PINs
        settingsController.updateOwnerSettings(new StoreSettingsController.UpdateStoreSettingsRequest(
                List.of("411026", "411039", "411045"),
                new BigDecimal("150"),
                new BigDecimal("30"),
                new BigDecimal("300"),
                "18:00",
                true));

        assertTrue(rules.isServiceable("411045"));
        assertTrue(addressService.list("9876543210").get(0).serviceable());

        // Owner removes 411045 -> address remains saved, but is marked unserviceable again
        settingsController.updateOwnerSettings(new StoreSettingsController.UpdateStoreSettingsRequest(
                List.of("411026", "411039"),
                new BigDecimal("150"),
                new BigDecimal("30"),
                new BigDecimal("300"),
                "18:00",
                true));

        assertFalse(rules.isServiceable("411045"));
        assertFalse(addressService.list("9876543210").get(0).serviceable());
    }
}
