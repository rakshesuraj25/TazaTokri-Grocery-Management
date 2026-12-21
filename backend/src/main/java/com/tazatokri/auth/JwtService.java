package com.tazatokri.auth;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Date;
import java.util.List;

import javax.crypto.SecretKey;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import com.tazatokri.user.Role;
import com.tazatokri.user.User;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;

@Service
public class JwtService {

    private final SecretKey key;
    private final long expirationMinutes;
    private final long shopExpirationMinutes;

    /** Same lifetime for everyone, for tests. */
    public JwtService(String secret, long expirationMinutes) {
        this(secret, expirationMinutes, expirationMinutes);
    }

    @Autowired
    public JwtService(@Value("${app.jwt.secret}") String secret,
                      @Value("${app.jwt.expiration-minutes}") long expirationMinutes,
                      @Value("${app.jwt.shop-expiration-minutes}") long shopExpirationMinutes) {
        if (secret == null || secret.isBlank()) {
            throw new IllegalStateException("CRITICAL SECURITY ERROR: app.jwt.secret must not be empty or null.");
        }
        if (secret.trim().startsWith("PLACEHOLDER_")) {
            throw new IllegalStateException("CRITICAL SECURITY ERROR: app.jwt.secret cannot use a PLACEHOLDER_ value.");
        }
        if (secret.getBytes(StandardCharsets.UTF_8).length < 32) {
            throw new IllegalStateException("CRITICAL SECURITY ERROR: app.jwt.secret must be at least 32 bytes (256 bits) for HMAC-SHA256.");
        }
        this.key = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
        this.expirationMinutes = expirationMinutes;
        this.shopExpirationMinutes = shopExpirationMinutes;
    }

    public String generateToken(User user) {
        Instant now = Instant.now();
        return Jwts.builder()
                .subject(user.getPhone())
                .claim("userId", user.getId())
                .claim("roles", user.getRoles().stream().map(Enum::name).toList())
                .claim("pf", user.getPasswordHash() == null ? null : passwordFingerprint(user.getPasswordHash()))
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plus(getExpirationMinutes(user), ChronoUnit.MINUTES)))
                .signWith(key)
                .compact();
    }

    public String generatePurposeToken(String subject, String purpose, java.util.Map<String, Object> extraClaims, long ttlMinutes) {
        Instant now = Instant.now();
        var builder = Jwts.builder()
                .subject(subject)
                .claim("purpose", purpose)
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plus(ttlMinutes, ChronoUnit.MINUTES)));
        if (extraClaims != null) {
            extraClaims.forEach(builder::claim);
        }
        return builder.signWith(key).compact();
    }

    /**
     * Keyed (HMAC-SHA256) digest for values that are embedded in client-visible tokens, such as
     * one-time verification codes. A plain hash of a 6-digit code can be brute-forced offline in
     * milliseconds because JWT claims are only signed, not encrypted; a keyed digest cannot be
     * recomputed without the server secret. A purpose-specific sub-key avoids reusing the raw
     * signing key for a second purpose.
     */
    public String keyedDigest(String data) {
        try {
            javax.crypto.Mac mac = javax.crypto.Mac.getInstance("HmacSHA256");
            mac.init(key);
            byte[] subKey = mac.doFinal("tazatokri-otp-digest-v1".getBytes(StandardCharsets.UTF_8));
            javax.crypto.Mac digestMac = javax.crypto.Mac.getInstance("HmacSHA256");
            digestMac.init(new javax.crypto.spec.SecretKeySpec(subKey, "HmacSHA256"));
            return java.util.HexFormat.of().formatHex(digestMac.doFinal(data.getBytes(StandardCharsets.UTF_8)));
        } catch (java.security.GeneralSecurityException e) {
            throw new IllegalStateException("Unable to compute keyed digest", e);
        }
    }

    /** Keyed fingerprint of the stored password hash; changes whenever the password changes. */
    public String passwordFingerprint(String passwordHash) {
        return keyedDigest("access-pf:" + passwordHash).substring(0, 16);
    }

    /** Owner, staff and riders stay logged in for a working day; customers for a short session. */
    public long getExpirationMinutes(User user) {
        boolean worksInShop = user.getRoles().stream().anyMatch(role -> role != Role.CUSTOMER);
        return worksInShop ? shopExpirationMinutes : expirationMinutes;
    }
    
    public Claims parseToken(String token) {
        return Jwts.parser()
                .verifyWith(key)
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }

    public boolean isValid(String token) {
        try {
            parseToken(token);
            return true;
        } catch (JwtException | IllegalArgumentException e) {
            return false;
        }
    }

    public List<String> extractRoles(Claims claims) {
        if (claims == null) {
            return List.of();
        }
        Object rawRoles = claims.get("roles");
        if (!(rawRoles instanceof List<?> list)) {
            return List.of();
        }
        return list.stream()
                .filter(String.class::isInstance)
                .map(String.class::cast)
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .toList();
    }
}