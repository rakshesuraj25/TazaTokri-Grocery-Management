package com.tazatokri;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.lang.reflect.Method;
import java.lang.reflect.Proxy;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

import org.junit.jupiter.api.Test;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

import com.tazatokri.auth.AccountController;
import com.tazatokri.auth.AccountSecurityService;
import com.tazatokri.auth.JwtService;
import com.tazatokri.common.BadRequestException;
import com.tazatokri.common.DuplicateResourceException;
import com.tazatokri.common.InvalidCredentialsException;
import com.tazatokri.user.Role;
import com.tazatokri.user.User;
import com.tazatokri.user.UserRepository;

class OwnerPhoneUpdateTests {

    @Test
    void ownerPutsTheirOwnNameAndStaffCannot() throws Exception {
        Harness h = harness();
        var saved = h.service().updateOwnerName("9999999999",
                new AccountSecurityService.ChangeNameRequest("  Test   Person "));
        assertEquals("Test Person", saved.getFullName());
        assertEquals("Test Person", h.store().get(1L).getFullName());

        assertThrows(BadRequestException.class, () -> h.service().updateOwnerName("9888888888",
                new AccountSecurityService.ChangeNameRequest("Someone Else")));
        assertEquals("Shop Staff", h.store().get(2L).getFullName());

        Method address = AccountController.class.getMethod("updateOwnerName",
                AccountSecurityService.ChangeNameRequest.class,
                org.springframework.security.core.Authentication.class);
        assertEquals("hasRole('OWNER')", address.getAnnotation(PreAuthorize.class).value());
    }

    private static final String JWT_SECRET = "test-isolated-jwt-secret-for-tests-only-must-be-32bytes-long";

    private record Harness(AccountSecurityService service, Map<Long, User> store, JwtService jwtService) {}

    private static Harness harness() {
        Map<Long, User> store = new ConcurrentHashMap<>();
        PasswordEncoder encoder = new BCryptPasswordEncoder();
        JwtService jwtService = new JwtService(JWT_SECRET, 60);

        User owner = new User();
        owner.setFullName("TazaTokri Owner");
        owner.setPhone("9999999999");
        owner.setPasswordHash(encoder.encode("Owner@1234"));
        owner.setRoles(Set.of(Role.OWNER));
        owner.setActive(true);
        setId(owner, 1L);
        store.put(1L, owner);

        User staff = new User();
        staff.setFullName("Shop Staff");
        staff.setPhone("9888888888");
        staff.setPasswordHash(encoder.encode("Staff@1234"));
        staff.setRoles(Set.of(Role.STAFF));
        staff.setActive(true);
        setId(staff, 2L);
        store.put(2L, staff);

        UserRepository repo = (UserRepository) Proxy.newProxyInstance(
                UserRepository.class.getClassLoader(),
                new Class<?>[] { UserRepository.class },
                (p, m, a) -> switch (m.getName()) {
                    case "findByPhone" -> store.values().stream()
                            .filter(u -> u.getPhone().equals(a[0]))
                            .findFirst();
                    case "existsByPhone" -> store.values().stream()
                            .anyMatch(u -> u.getPhone().equals(a[0]));
                    case "save" -> {
                        User u = (User) a[0];
                        store.put(u.getId(), u);
                        yield u;
                    }
                    default -> throw new UnsupportedOperationException(m.getName());
                });

        return new Harness(new AccountSecurityService(repo, encoder, jwtService, false), store, jwtService);
    }

    private static void setId(User u, Long id) {
        try {
            var f = User.class.getDeclaredField("id");
            f.setAccessible(true);
            f.set(u, id);
        } catch (Exception e) {
            throw new RuntimeException(e);
        }
    }

    @Test
    void ownerEndpointRequiresOwnerRole() throws Exception {
        Method m = AccountController.class.getMethod(
                "updateOwnerPhone",
                AccountSecurityService.ChangePhoneRequest.class,
                org.springframework.security.core.Authentication.class);
        PreAuthorize pre = m.getAnnotation(PreAuthorize.class);
        assertNotNull(pre);
        assertTrue(pre.value().contains("OWNER"));
    }

    @Test
    void ownerCanUpdatePersonalPhoneAndReceivesFreshJwt() {
        Harness h = harness();
        var res = h.service().updateOwnerPhoneDirect(
                "9999999999",
                new AccountSecurityService.ChangePhoneRequest("9765432109", "Owner@1234"));

        assertEquals("9765432109", res.user().getPhone());
        assertEquals("9765432109", h.store().get(1L).getPhone());
        assertNotNull(res.token());
        assertNotEquals("", res.token());
        assertEquals("9765432109", h.jwtService().parseToken(res.token()).getSubject());
    }

    @Test
    void rejectsWrongPasswordDuplicatePhoneSamePhoneAndNonOwner() {
        Harness h = harness();

        assertThrows(BadRequestException.class, () -> h.service().updateOwnerPhoneDirect(
                "9999999999",
                new AccountSecurityService.ChangePhoneRequest("9765432109", "WrongPass1")));

        assertThrows(DuplicateResourceException.class, () -> h.service().updateOwnerPhoneDirect(
                "9999999999",
                new AccountSecurityService.ChangePhoneRequest("9888888888", "Owner@1234")));

        assertThrows(BadRequestException.class, () -> h.service().updateOwnerPhoneDirect(
                "9999999999",
                new AccountSecurityService.ChangePhoneRequest("9999999999", "Owner@1234")));

        assertThrows(BadRequestException.class, () -> h.service().updateOwnerPhoneDirect(
                "9888888888",
                new AccountSecurityService.ChangePhoneRequest("9765432109", "Staff@1234")));
    }
}
