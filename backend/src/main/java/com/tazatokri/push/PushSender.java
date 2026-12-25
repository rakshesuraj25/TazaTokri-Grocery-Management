package com.tazatokri.push;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.security.GeneralSecurityException;
import java.time.Clock;
import java.time.Duration;
import java.util.List;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/** Hands one locked alert to the phone maker's push service. */
@Component
public class PushSender {

	enum Result { SENT, GONE, FAILED }

	/** Only the real push services. Without this list somebody could make our server call any address. */
	private static final List<String> SERVICES = List.of("fcm.googleapis.com", ".push.services.mozilla.com",
			".push.apple.com", ".notify.windows.com");

	private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5))
			.followRedirects(HttpClient.Redirect.NEVER).build();
	private final String contact;
	private final Clock clock;

	public PushSender(@Value("${app.push.contact:https://tazatokri-grocery-management.pages.dev}") String contact, Clock clock) {
		this.contact = contact;
		this.clock = clock;
	}

	static boolean allowed(String endpoint) {
		try {
			URI uri = URI.create(endpoint);
			String host = uri.getHost();
			return "https".equals(uri.getScheme()) && host != null && uri.getPort() == -1 && uri.getUserInfo() == null
					&& SERVICES.stream().anyMatch(s -> s.startsWith(".") ? host.endsWith(s) : host.equals(s));
		} catch (IllegalArgumentException e) {
			return false;
		}
	}

	Result send(PushSubscription to, String json, Duration keepFor, PushKeys keys)
			throws GeneralSecurityException, IOException, InterruptedException {
		if (!allowed(to.getEndpoint())) return Result.GONE;
		URI uri = URI.create(to.getEndpoint());
		String note = WebPushCrypto.signedNote("https://" + uri.getHost(), contact,
				clock.instant().plus(Duration.ofHours(12)).getEpochSecond(),
				WebPushCrypto.privateKey(WebPushCrypto.unb64(keys.getPrivateKey())));
		byte[] locked = WebPushCrypto.encrypt(json, WebPushCrypto.unb64(to.getPhoneKey()),
				WebPushCrypto.unb64(to.getAuthSecret()));
		HttpRequest request = HttpRequest.newBuilder(uri).timeout(Duration.ofSeconds(10))
				.header("Authorization", "vapid t=" + note + ", k=" + keys.getPublicKey())
				.header("Content-Encoding", "aes128gcm")
				.header("Content-Type", "application/octet-stream")
				.header("TTL", String.valueOf(keepFor.toSeconds()))
				.header("Urgency", "high")
				.POST(HttpRequest.BodyPublishers.ofByteArray(locked)).build();
		int status = http.send(request, HttpResponse.BodyHandlers.discarding()).statusCode();
		if (status == 404 || status == 410) return Result.GONE;
		return status >= 200 && status < 300 ? Result.SENT : Result.FAILED;
	}
}
