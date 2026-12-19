package com.tazatokri.auth;

import java.io.IOException;
import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import com.tazatokri.user.UserRepository;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

@Component
public class JwtAuthFilter extends OncePerRequestFilter {

    private final JwtService jwtService;
    private final UserRepository userRepository;

    public JwtAuthFilter(JwtService jwtService) {
        this(jwtService, null);
    }

    @Autowired
    public JwtAuthFilter(JwtService jwtService, UserRepository userRepository) {
        this.jwtService = jwtService;
        this.userRepository = userRepository;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain chain) throws ServletException, IOException {

        String header = request.getHeader("Authorization");

        if (header != null && header.startsWith("Bearer ")) {
            String token = header.substring(7).trim();

            if (!token.isEmpty()) {
                try {
                    Claims claims = jwtService.parseToken(token);
                    List<String> roles;
                    String subject = claims.getSubject();
                    String purpose = claims.get("purpose", String.class);
                    if (purpose != null) {
                        // Purpose-scoped tokens (password reset, verification) cannot be used as bearer auth
                        SecurityContextHolder.clearContext();
                    } else if (subject != null && !subject.isBlank()
                            && (roles = resolveCurrentRoles(claims, subject)) != null) {
                        List<SimpleGrantedAuthority> authorities = roles.stream()
                                .map(role -> new SimpleGrantedAuthority("ROLE_" + role))
                                .toList();

                        UsernamePasswordAuthenticationToken authentication =
                                new UsernamePasswordAuthenticationToken(subject, null, authorities);

                        SecurityContextHolder.getContext().setAuthentication(authentication);
                    }
                } catch (JwtException | IllegalArgumentException ex) {
                    SecurityContextHolder.clearContext();
                }
            }
        }

        chain.doFilter(request, response);
    }

    /**
     * Returns the roles to grant, or null if the token must be rejected. Roles come from the database,
     * so demoting or removing a role takes effect on the next request instead of at token expiry.
     * Tokens carrying a password fingerprint ("pf") stop working once the password changes; tokens
     * issued before that claim existed are still accepted until they expire.
     */
    private List<String> resolveCurrentRoles(Claims claims, String subject) {
        if (userRepository == null) {
            return jwtService.extractRoles(claims);
        }
        Number userIdNum = claims.get("userId", Number.class);
        if (userIdNum != null) {
            List<UserRepository.AuthRow> rows = userRepository.findAuthRowsById(userIdNum.longValue());
            if (rows == null || rows.isEmpty() || !subject.equals(rows.get(0).getPhone())) {
                return null;
            }
            String pf = claims.get("pf", String.class);
            if (pf != null && !pf.equals(jwtService.passwordFingerprint(rows.get(0).getPasswordHash()))) {
                return null;
            }
            return rows.stream().map(r -> r.getRole().name()).distinct().toList();
        }
        boolean active = userRepository.findAuthValidityByPhone(subject)
                .map(UserRepository.AuthValidityProjection::isActive)
                .orElse(false);
        return active ? jwtService.extractRoles(claims) : null;
    }
}