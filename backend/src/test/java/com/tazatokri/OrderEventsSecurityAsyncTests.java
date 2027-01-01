package com.tazatokri;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.lang.reflect.Proxy;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Date;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.atomic.AtomicBoolean;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Import;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.mock.web.MockServletContext;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.AuthenticationCredentialsNotFoundException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.FilterChainProxy;
import org.springframework.web.context.support.AnnotationConfigWebApplicationContext;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import com.tazatokri.auth.JwtAuthFilter;
import com.tazatokri.auth.JwtService;
import com.tazatokri.common.RateLimitFilter;
import com.tazatokri.common.RateLimitService;
import com.tazatokri.common.SecurityConfig;
import com.tazatokri.order.OrderEventsController;
import com.tazatokri.order.OrderEventsService;
import com.tazatokri.user.Role;
import com.tazatokri.user.User;
import com.tazatokri.user.UserRepository;

import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import jakarta.servlet.DispatcherType;
import jakarta.servlet.Servlet;
import jakarta.servlet.ServletConfig;
import jakarta.servlet.ServletException;
import jakarta.servlet.ServletRequest;
import jakarta.servlet.ServletResponse;

class OrderEventsSecurityAsyncTests {

    private static final String TEST_SECRET = "sse-async-security-test-secret-key-at-least-32-bytes";

    @Configuration
    @Import({ SecurityConfig.class })
    static class TestAppConfig {

        @Bean
        JwtService jwtService() {
            return new JwtService(TEST_SECRET, 60);
        }

        @Bean
        UserRepository userRepository() {
            User staff = new User();
            staff.setId(2L);
            staff.setPhone("9999999999");
            staff.setFullName("Staff User");
            staff.setActive(true);
            staff.setRoles(Set.of(Role.STAFF));

            User customer = new User();
            customer.setId(10L);
            customer.setPhone("9876543210");
            customer.setFullName("Customer User");
            customer.setActive(true);
            customer.setRoles(Set.of(Role.CUSTOMER));

            return (UserRepository) Proxy.newProxyInstance(
                    UserRepository.class.getClassLoader(),
                    new Class<?>[] { UserRepository.class },
                    (proxy, method, args) -> {
                        if ("hashCode".equals(method.getName())) {
                            return System.identityHashCode(proxy);
                        }
                        if ("equals".equals(method.getName())) {
                            return args != null && args.length == 1 && proxy == args[0];
                        }
                        if ("toString".equals(method.getName())) {
                            return "UserRepositoryProxy";
                        }
                        if ("findAuthValidityById".equals(method.getName()) && args != null && args.length == 1) {
                            Long id = (Long) args[0];
                            User match = id == 2L ? staff : (id == 10L ? customer : null);
                            return Optional.ofNullable(match).map(u -> new UserRepository.AuthValidityProjection() {
                                @Override
                                public String getPhone() { return u.getPhone(); }
                                @Override
                                public boolean isActive() { return u.isActive(); }
                            });
                        }
                        if ("findAuthRowsById".equals(method.getName()) && args != null && args.length == 1) {
                            Long id = (Long) args[0];
                            User match = id == 2L ? staff : (id == 10L ? customer : null);
                            if (match == null || !match.isActive()) return java.util.List.of();
                            return match.getRoles().stream().map(role -> (UserRepository.AuthRow) new UserRepository.AuthRow() {
                                @Override public String getPhone() { return match.getPhone(); }
                                @Override public String getPasswordHash() { return match.getPasswordHash(); }
                                @Override public com.tazatokri.user.Role getRole() { return role; }
                            }).toList();
                        }
                        if ("findByPhone".equals(method.getName()) && args != null && args.length == 1) {
                            String phone = (String) args[0];
                            if ("9999999999".equals(phone)) return Optional.of(staff);
                            if ("9876543210".equals(phone)) return Optional.of(customer);
                            return Optional.empty();
                        }
                        return null;
                    });
        }

        @Bean
        JwtAuthFilter jwtAuthFilter(JwtService jwtService, UserRepository userRepository) {
            return new JwtAuthFilter(jwtService, userRepository);
        }

        @Bean
        RateLimitService rateLimitService() {
            return new RateLimitService();
        }

        @Bean
        RateLimitFilter rateLimitFilter(RateLimitService rateLimitService) {
            return new RateLimitFilter(rateLimitService, false, "127.0.0.1", "");
        }

        @Bean
        OrderEventsService orderEventsService() {
            return new OrderEventsService();
        }

        @Bean
        OrderEventsController orderEventsController(OrderEventsService events, UserRepository users) {
            return new OrderEventsController(events, users);
        }
    }

    private static AnnotationConfigWebApplicationContext ctx;
    private static JwtService jwtService;
    private static FilterChainProxy springSecurityFilterChain;
    private static OrderEventsService orderEventsService;
    private static OrderEventsController orderEventsController;

    @BeforeAll
    static void initContext() {
        ctx = new AnnotationConfigWebApplicationContext();
        ctx.setServletContext(new MockServletContext());
        ctx.register(TestAppConfig.class);
        ctx.refresh();
        jwtService = ctx.getBean(JwtService.class);
        springSecurityFilterChain = ctx.getBean("springSecurityFilterChain", FilterChainProxy.class);
        orderEventsService = ctx.getBean(OrderEventsService.class);
        orderEventsController = ctx.getBean(OrderEventsController.class);
    }

    @AfterEach
    void clearContext() {
        SecurityContextHolder.clearContext();
    }

    private static String tokenFor(Long userId, String phone, Role role) {
        User u = new User();
        u.setId(userId);
        u.setPhone(phone);
        u.setRoles(Set.of(role));
        return jwtService.generateToken(u);
    }

    private static Servlet capturingServlet(AtomicBoolean reached, Runnable onService) {
        return new Servlet() {
            @Override public void init(ServletConfig config) {}
            @Override public ServletConfig getServletConfig() { return null; }
            @Override public String getServletInfo() { return "test"; }
            @Override public void destroy() {}
            @Override
            public void service(ServletRequest req, ServletResponse res) {
                reached.set(true);
                if (onService != null) onService.run();
            }
        };
    }

    @Test
    void staffSseStreamAndAsyncRedispatchSucceedWithoutAccessDenied() throws Exception {
        String token = tokenFor(2L, "9999999999", Role.STAFF);

        MockHttpServletRequest req = new MockHttpServletRequest("GET", "/api/orders/stream");
        req.addHeader("Authorization", "Bearer " + token);
        MockHttpServletResponse res = new MockHttpServletResponse();
        AtomicBoolean reached = new AtomicBoolean(false);

        springSecurityFilterChain.doFilter(req, res, new MockFilterChain(capturingServlet(reached, () -> {
            Authentication auth = SecurityContextHolder.getContext().getAuthentication();
            assertTrue(auth != null && auth.isAuthenticated());
            assertTrue(auth.getAuthorities().stream().anyMatch(a -> "ROLE_STAFF".equals(a.getAuthority())));
            SseEmitter emitter = orderEventsController.streamOps();
            emitter.complete();
        })));

        assertTrue(reached.get());
        assertEquals(200, res.getStatus());

        SecurityContextHolder.clearContext();
        MockHttpServletRequest asyncReq = new MockHttpServletRequest("GET", "/api/orders/stream");
        asyncReq.setDispatcherType(DispatcherType.ASYNC);
        MockHttpServletResponse asyncRes = new MockHttpServletResponse();
        asyncRes.setCommitted(true);
        AtomicBoolean asyncReached = new AtomicBoolean(false);

        springSecurityFilterChain.doFilter(asyncReq, asyncRes, new MockFilterChain(capturingServlet(asyncReached, null)));

        assertTrue(asyncReached.get());
        assertEquals(200, asyncRes.getStatus());
        assertEquals("", asyncRes.getContentAsString());
    }

    @Test
    void customerSseStreamAndAsyncRedispatchSucceedWithoutAccessDenied() throws Exception {
        String customerToken = tokenFor(10L, "9876543210", Role.CUSTOMER);

        MockHttpServletRequest req = new MockHttpServletRequest("GET", "/api/customer/orders/stream");
        req.addHeader("Authorization", "Bearer " + customerToken);
        MockHttpServletResponse res = new MockHttpServletResponse();
        AtomicBoolean reached = new AtomicBoolean(false);

        springSecurityFilterChain.doFilter(req, res, new MockFilterChain(capturingServlet(reached, () -> {
            Authentication auth = SecurityContextHolder.getContext().getAuthentication();
            assertTrue(auth != null && auth.isAuthenticated());
            SseEmitter emitter = orderEventsController.streamCustomer(auth);
            emitter.complete();
        })));

        assertTrue(reached.get());
        assertEquals(200, res.getStatus());

        SecurityContextHolder.clearContext();
        MockHttpServletRequest asyncReq = new MockHttpServletRequest("GET", "/api/customer/orders/stream");
        asyncReq.setDispatcherType(DispatcherType.ASYNC);
        MockHttpServletResponse asyncRes = new MockHttpServletResponse();
        asyncRes.setCommitted(true);
        AtomicBoolean asyncReached = new AtomicBoolean(false);

        springSecurityFilterChain.doFilter(asyncReq, asyncRes, new MockFilterChain(capturingServlet(asyncReached, null)));

        assertTrue(asyncReached.get());
        assertEquals(200, asyncRes.getStatus());
        assertEquals("", asyncRes.getContentAsString());
        assertTrue(orderEventsService.activeSubscribers() >= 0);
    }

    @Test
    void unauthenticatedAndExpiredJwtRequestsAreRejectedWith401() throws Exception {
        MockHttpServletRequest unauthReq = new MockHttpServletRequest("GET", "/api/orders/stream");
        MockHttpServletResponse unauthRes = new MockHttpServletResponse();
        AtomicBoolean reached = new AtomicBoolean(false);
        springSecurityFilterChain.doFilter(unauthReq, unauthRes, new MockFilterChain(capturingServlet(reached, null)));
        assertFalse(reached.get());
        assertEquals(401, unauthRes.getStatus());

        var key = Keys.hmacShaKeyFor(TEST_SECRET.getBytes(StandardCharsets.UTF_8));
        String expiredToken = Jwts.builder()
                .subject("9999999999")
                .claim("userId", 2L)
                .claim("roles", List.of("STAFF"))
                .issuedAt(Date.from(Instant.now().minus(2, ChronoUnit.HOURS)))
                .expiration(Date.from(Instant.now().minus(1, ChronoUnit.HOURS)))
                .signWith(key)
                .compact();

        MockHttpServletRequest expiredReq = new MockHttpServletRequest("GET", "/api/orders/stream");
        expiredReq.addHeader("Authorization", "Bearer " + expiredToken);
        MockHttpServletResponse expiredRes = new MockHttpServletResponse();
        AtomicBoolean expiredReached = new AtomicBoolean(false);
        springSecurityFilterChain.doFilter(expiredReq, expiredRes, new MockFilterChain(capturingServlet(expiredReached, null)));
        assertFalse(expiredReached.get());
        assertEquals(401, expiredRes.getStatus());
    }

    @Test
    void wrongRoleIsRejectedByPreAuthorizeAndCommittedResponseIsNotModified() throws Exception {
        String customerToken = tokenFor(10L, "9876543210", Role.CUSTOMER);
        String staffToken = tokenFor(2L, "9999999999", Role.STAFF);

        // CUSTOMER calling ops stream is rejected by @PreAuthorize -> 403 via ExceptionTranslationFilter
        MockHttpServletRequest custToOpsReq = new MockHttpServletRequest("GET", "/api/orders/stream");
        custToOpsReq.addHeader("Authorization", "Bearer " + customerToken);
        MockHttpServletResponse custToOpsRes = new MockHttpServletResponse();
        springSecurityFilterChain.doFilter(custToOpsReq, custToOpsRes,
                new MockFilterChain(capturingServlet(new AtomicBoolean(false), () -> orderEventsController.streamOps())));
        assertEquals(403, custToOpsRes.getStatus());
        assertTrue(custToOpsRes.getContentAsString().contains("You do not have permission"));

        // STAFF calling customer stream is rejected by @PreAuthorize -> 403
        MockHttpServletRequest staffToCustReq = new MockHttpServletRequest("GET", "/api/customer/orders/stream");
        staffToCustReq.addHeader("Authorization", "Bearer " + staffToken);
        MockHttpServletResponse staffToCustRes = new MockHttpServletResponse();
        springSecurityFilterChain.doFilter(staffToCustReq, staffToCustRes,
                new MockFilterChain(capturingServlet(new AtomicBoolean(false), () -> {
                    Authentication auth = SecurityContextHolder.getContext().getAuthentication();
                    orderEventsController.streamCustomer(auth);
                })));
        assertEquals(403, staffToCustRes.getStatus());
        assertTrue(staffToCustRes.getContentAsString().contains("You do not have permission"));

        // Direct @PreAuthorize check also enforces method-level security
        SecurityContextHolder.clearContext();
        assertThrows(AuthenticationCredentialsNotFoundException.class, () -> orderEventsController.streamOps());

        // Committed response is never written to again even if AccessDeniedException occurs
        MockHttpServletRequest committedReq = new MockHttpServletRequest("GET", "/api/orders/stream");
        committedReq.addHeader("Authorization", "Bearer " + customerToken);
        MockHttpServletResponse committedRes = new MockHttpServletResponse();
        committedRes.setCommitted(true);
        ServletException thrown = assertThrows(ServletException.class, () -> springSecurityFilterChain.doFilter(
                committedReq,
                committedRes,
                new MockFilterChain(capturingServlet(new AtomicBoolean(false), () -> orderEventsController.streamOps()))));
        assertTrue(thrown.getCause() instanceof AccessDeniedException);
        assertEquals("", committedRes.getContentAsString());
        assertNull(SecurityContextHolder.getContext().getAuthentication());
    }
}
