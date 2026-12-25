package com.tazatokri.push;

import java.math.BigInteger;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.AlgorithmParameters;
import java.security.GeneralSecurityException;
import java.security.KeyFactory;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.SecureRandom;
import java.security.Signature;
import java.security.interfaces.ECPrivateKey;
import java.security.interfaces.ECPublicKey;
import java.security.spec.ECGenParameterSpec;
import java.security.spec.ECParameterSpec;
import java.security.spec.ECPoint;
import java.security.spec.ECPrivateKeySpec;
import java.security.spec.ECPublicKeySpec;
import java.util.Arrays;
import java.util.Base64;

import javax.crypto.Cipher;
import javax.crypto.KeyAgreement;
import javax.crypto.Mac;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;

/**
 * The two standards behind a phone alert, with Java's own cryptography: the text is locked so that only the phone can
 * read it (RFC 8291), and a signed note proves that our app sent it (RFC 8292).
 */
final class WebPushCrypto {

	private static final int RECORD_SIZE = 4096;
	private static final SecureRandom RANDOM = new SecureRandom();
	private static final Base64.Encoder B64 = Base64.getUrlEncoder().withoutPadding();

	private WebPushCrypto() {}

	static String b64(byte[] bytes) {
		return B64.encodeToString(bytes);
	}

	static byte[] unb64(String text) {
		return Base64.getUrlDecoder().decode(text);
	}

	static KeyPair newKeyPair() {
		try {
			KeyPairGenerator g = KeyPairGenerator.getInstance("EC");
			g.initialize(new ECGenParameterSpec("secp256r1"), RANDOM);
			return g.generateKeyPair();
		} catch (GeneralSecurityException e) {
			throw new IllegalStateException(e);
		}
	}

	/** 65 bytes: 4, x, y. */
	static byte[] publicBytes(ECPublicKey key) {
		byte[] out = new byte[65];
		out[0] = 4;
		copy(key.getW().getAffineX(), out, 1);
		copy(key.getW().getAffineY(), out, 33);
		return out;
	}

	static byte[] privateBytes(ECPrivateKey key) {
		byte[] out = new byte[32];
		copy(key.getS(), out, 0);
		return out;
	}

	private static void copy(BigInteger n, byte[] out, int at) {
		byte[] b = n.toByteArray();
		int from = Math.max(0, b.length - 32);
		System.arraycopy(b, from, out, at + 32 - (b.length - from), b.length - from);
	}

	private static ECParameterSpec curve() throws GeneralSecurityException {
		AlgorithmParameters p = AlgorithmParameters.getInstance("EC");
		p.init(new ECGenParameterSpec("secp256r1"));
		return p.getParameterSpec(ECParameterSpec.class);
	}

	/** Refuses anything that is not a point on the curve. */
	static ECPublicKey publicKey(byte[] raw) throws GeneralSecurityException {
		if (raw.length != 65 || raw[0] != 4) throw new GeneralSecurityException("Not an uncompressed P-256 key");
		BigInteger x = new BigInteger(1, Arrays.copyOfRange(raw, 1, 33));
		BigInteger y = new BigInteger(1, Arrays.copyOfRange(raw, 33, 65));
		ECParameterSpec curve = curve();
		BigInteger p = ((java.security.spec.ECFieldFp) curve.getCurve().getField()).getP();
		BigInteger right = x.pow(3).add(curve.getCurve().getA().multiply(x)).add(curve.getCurve().getB()).mod(p);
		if (x.compareTo(p) >= 0 || y.compareTo(p) >= 0 || !y.pow(2).mod(p).equals(right)) {
			throw new GeneralSecurityException("Not a point on the curve");
		}
		return (ECPublicKey) KeyFactory.getInstance("EC").generatePublic(new ECPublicKeySpec(new ECPoint(x, y), curve));
	}

	static ECPrivateKey privateKey(byte[] raw) throws GeneralSecurityException {
		return (ECPrivateKey) KeyFactory.getInstance("EC")
				.generatePrivate(new ECPrivateKeySpec(new BigInteger(1, raw), curve()));
	}

	static byte[] encrypt(String text, byte[] phoneKey, byte[] phoneSecret) throws GeneralSecurityException {
		byte[] salt = new byte[16];
		RANDOM.nextBytes(salt);
		KeyPair once = newKeyPair();
		return encrypt(text.getBytes(StandardCharsets.UTF_8), phoneKey, phoneSecret, (ECPublicKey) once.getPublic(),
				(ECPrivateKey) once.getPrivate(), salt);
	}

	/** With a given one-time key and salt, so the example of RFC 8291 can be checked. */
	static byte[] encrypt(byte[] text, byte[] phoneKey, byte[] phoneSecret, ECPublicKey oncePublic,
			ECPrivateKey oncePrivate, byte[] salt) throws GeneralSecurityException {
		KeyAgreement agreement = KeyAgreement.getInstance("ECDH");
		agreement.init(oncePrivate);
		agreement.doPhase(publicKey(phoneKey), true);
		byte[] onceKey = publicBytes(oncePublic);

		byte[] first = hmac(phoneSecret, agreement.generateSecret());
		byte[] shared = hmac(first, join(ascii("WebPush: info\0"), phoneKey, onceKey, new byte[] { 1 }));
		byte[] mixed = hmac(salt, shared);
		byte[] key = Arrays.copyOf(hmac(mixed, ascii("Content-Encoding: aes128gcm\0\1")), 16);
		byte[] nonce = Arrays.copyOf(hmac(mixed, ascii("Content-Encoding: nonce\0\1")), 12);

		Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
		cipher.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(key, "AES"), new GCMParameterSpec(128, nonce));
		byte[] locked = cipher.doFinal(join(text, new byte[] { 2 }));
		return ByteBuffer.allocate(16 + 4 + 1 + onceKey.length + locked.length)
				.put(salt).putInt(RECORD_SIZE).put((byte) onceKey.length).put(onceKey).put(locked).array();
	}

	/** The signed note: who we are (contact) and for which push service this alert is, valid until the given second. */
	static String signedNote(String audience, String contact, long expiresAt, ECPrivateKey key)
			throws GeneralSecurityException {
		String head = b64(ascii("{\"typ\":\"JWT\",\"alg\":\"ES256\"}"));
		String body = b64(ascii("{\"aud\":\"" + audience + "\",\"exp\":" + expiresAt + ",\"sub\":\"" + contact + "\"}"));
		Signature s = Signature.getInstance("SHA256withECDSAinP1363Format");
		s.initSign(key, RANDOM);
		s.update(ascii(head + "." + body));
		return head + "." + body + "." + b64(s.sign());
	}

	private static byte[] hmac(byte[] key, byte[] data) throws GeneralSecurityException {
		Mac mac = Mac.getInstance("HmacSHA256");
		mac.init(new SecretKeySpec(key, "HmacSHA256"));
		return mac.doFinal(data);
	}

	private static byte[] ascii(String s) {
		return s.getBytes(StandardCharsets.US_ASCII);
	}

	private static byte[] join(byte[]... parts) {
		int n = 0;
		for (byte[] p : parts) n += p.length;
		ByteBuffer out = ByteBuffer.allocate(n);
		for (byte[] p : parts) out.put(p);
		return out.array();
	}
}
