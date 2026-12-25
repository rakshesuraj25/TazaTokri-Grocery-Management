package com.tazatokri.common;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import com.sun.net.httpserver.HttpServer;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/** Crash reports go to a pretend Sentry on this computer. All personal data here is made up. */
class SentrySenderTests {

	private final List<String> bodies = new CopyOnWriteArrayList<>();
	private final List<String> paths = new CopyOnWriteArrayList<>();
	private final List<String> auth = new CopyOnWriteArrayList<>();
	private HttpServer server;
	private String dsn;

	@BeforeEach
	void start() throws Exception {
		server = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
		server.createContext("/", exchange -> {
			bodies.add(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
			paths.add(exchange.getRequestURI().getPath());
			auth.add(exchange.getRequestHeaders().getFirst("X-Sentry-Auth"));
			exchange.sendResponseHeaders(200, -1);
			exchange.close();
		});
		server.start();
		dsn = "http://publickey@" + server.getAddress().getHostString() + ":" + server.getAddress().getPort() + "/42";
	}

	@AfterEach
	void stop() {
		server.stop(0);
	}

	@Test
	void sendsTheErrorWithoutPersonalData() {
		SentryErrorReporter reporter = new SentryErrorReporter(dsn, "production", 0.1);
		assertTrue(reporter.isEnabled());
		reporter.captureException("INTERNAL_SERVER_ERROR", "/api/orders/7", new IllegalStateException(
				"Duplicate entry 'Asha Patil' for 9876543210, asha@example.com, code 482913, password=Secret12"));
		reporter.stop(); // waits for the report to leave

		assertEquals(List.of("/api/42/envelope/"), paths);
		assertTrue(auth.get(0).contains("sentry_key=publickey"));
		String body = bodies.get(0);
		for (String secret : List.of("Asha", "9876543210", "asha@", "482913", "Secret12")) {
			assertFalse(body.contains(secret), secret + " must not leave the server");
		}
		String[] lines = body.split("\n");
		assertEquals(3, lines.length);
		JsonNode event = new ObjectMapper().readTree(lines[2]);
		assertEquals("production", event.get("environment").asString());
		assertEquals("/api/orders/7", event.get("transaction").asString());
		JsonNode error = event.get("exception").get("values").get(0);
		assertEquals("IllegalStateException", error.get("type").asString());
		JsonNode frames = error.get("stacktrace").get("frames");
		assertTrue(frames.get(frames.size() - 1).get("function").asString().contains("sendsTheError"),
				"the newest call comes last");
	}

	@Test
	void theSameErrorIsSentOnce() {
		SentrySender sender = SentrySender.forDsn(dsn, "test");
		for (int i = 0; i < 20; i++) sender.send(report("same fault"));
		sender.close();
		assertEquals(1, bodies.size());
	}

	@Test
	void webAppCrashesAreCleanedToo() {
		SentryErrorReporter reporter = new SentryErrorReporter(dsn, "production", 0.1);
		reporter.captureClientError("PAGE_CRASH", "/shop/orders/7", "x is undefined for +91 98765 43210", "at Shop.tsx:4");
		reporter.stop();
		assertEquals(1, bodies.size());
		assertTrue(bodies.get(0).contains("x is undefined"));
		assertFalse(bodies.get(0).contains("43210"));
	}

	@Test
	void offWhenTheAddressIsMissingOrWrong() {
		assertNull(SentrySender.forDsn("", "test"));
		assertNull(SentrySender.forDsn("not a dsn", "test"));
		assertNull(SentrySender.forDsn("https://sentry.io/42", "test"));
		SentryErrorReporter off = new SentryErrorReporter("", "test", 0.1);
		off.captureClientError("PAGE_CRASH", "/shop", "boom", null);
		off.stop();
		assertTrue(bodies.isEmpty());
	}

	private static SentrySender.Report report(String message) {
		return new SentrySender.Report("java", "TEST", "/x", "none", "RuntimeException", message, null, List.of());
	}
}
