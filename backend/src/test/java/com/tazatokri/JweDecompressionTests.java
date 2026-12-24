package com.tazatokri;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;

import com.tazatokri.auth.JwtService;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import java.security.KeyPair;
import org.junit.jupiter.api.Test;

/**
 * GHSA-j78m-9g88-c867: JJWT (through 0.13.0) can be made to unpack a huge compressed JWE (encrypted
 * token) and run out of memory. No fixed version exists yet. Our app only accepts HMAC-signed tokens
 * and has no key to decrypt a JWE, so it must refuse one before unpacking it. If this test fails,
 * the scan exception in scripts/check-maven-vulns.py is no longer safe.
 */
class JweDecompressionTests {

	private static final String SECRET = "test-secret-key-that-is-at-least-32-bytes-long-for-hmac";

	@Test
	void compressedEncryptedTokenIsRefusedWithoutUnpacking() {
		KeyPair attacker = Jwts.SIG.RS256.keyPair().build();
		// About 50 MB of zeros, compressed to a few kilobytes.
		String bomb = Jwts.builder()
				.content(new byte[50 * 1024 * 1024])
				.compressWith(Jwts.ZIP.DEF)
				.encryptWith(attacker.getPublic(), Jwts.KEY.RSA_OAEP_256, Jwts.ENC.A256GCM)
				.compact();

		JwtService jwt = new JwtService(SECRET, 60);
		long before = usedMemory();
		assertThrows(JwtException.class, () -> jwt.parseToken(bomb));
		assertFalse(jwt.isValid(bomb));
		// Refused before decryption, so nothing near 50 MB was allocated.
		assertFalse(usedMemory() - before > 40L * 1024 * 1024);
	}

	private static long usedMemory() {
		Runtime r = Runtime.getRuntime();
		return r.totalMemory() - r.freeMemory();
	}
}
