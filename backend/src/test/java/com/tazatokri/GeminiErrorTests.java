package com.tazatokri;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import com.sun.net.httpserver.HttpServer;
import com.tazatokri.ai.AiModelException;
import com.tazatokri.ai.AiModelException.Reason;
import com.tazatokri.ai.GeminiProvider;
import com.tazatokri.assistant.GeminiAssistantModel;
import com.tazatokri.common.GlobalExceptionHandler;

import tools.jackson.databind.ObjectMapper;

/** How the real Gemini connection handles Google's errors, against a small local server. */
class GeminiErrorTests {

	private record Reply(int status, String body) {}

	private static final Reply OK = new Reply(200, "{\"candidates\":[]}");
	private static final Reply OVERLOADED = new Reply(503, "{\"error\":{\"code\":503,\"status\":\"UNAVAILABLE\"}}");

	private final List<Reply> replies = new ArrayList<>();
	private final List<String> paths = Collections.synchronizedList(new ArrayList<>());
	private HttpServer server;

	@BeforeEach
	void start() throws IOException {
		server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
		server.createContext("/", exchange -> {
			exchange.getRequestBody().readAllBytes();
			paths.add(exchange.getRequestURI().getPath());
			Reply r = replies.get(Math.min(paths.size(), replies.size()) - 1);
			byte[] body = r.body().getBytes(StandardCharsets.UTF_8);
			exchange.sendResponseHeaders(r.status(), body.length);
			exchange.getResponseBody().write(body);
			exchange.close();
		});
		server.start();
	}

	@AfterEach
	void stop() {
		server.stop(0);
	}

	private GeminiProvider gemini() {
		return new GeminiProvider(true, "test-key", "backup-model", 0, new ObjectMapper(),
				"http://127.0.0.1:" + server.getAddress().getPort(), Duration.ofMillis(1));
	}

	private Reason failure() {
		return assertThrows(AiModelException.class, () -> gemini().generateRaw("main-model", Map.of())).getReason();
	}

	private static Reply limit(String quotaId) {
		return new Reply(429, "{\"error\":{\"code\":429,\"status\":\"RESOURCE_EXHAUSTED\",\"details\":[{\"violations\":[{\"quotaId\":\""
				+ quotaId + "\"}]}]}}");
	}

	@Test
	void readsOneVectorPerText() {
		replies.add(new Reply(200, "{\"embeddings\":[{\"values\":[0.5,1]},{\"values\":[0,2]}]}"));
		List<float[]> v = gemini().embed("embed", List.of("a", "b"));
		assertEquals(List.of("/v1beta/models/embed:batchEmbedContents"), paths);
		assertEquals(2, v.size());
		assertEquals(0.5f, v.get(0)[0]);
		// Fewer vectors than texts cannot be matched up, so it counts as a failure.
		assertThrows(AiModelException.class, () -> gemini().embed("embed", List.of("a")));
	}

	@Test
	void anOverloadedModelIsTriedOnceMore() {
		replies.addAll(List.of(OVERLOADED, OK));
		gemini().generateRaw("main-model", Map.of());
		assertEquals(List.of("/v1beta/models/main-model:generateContent", "/v1beta/models/main-model:generateContent"), paths);
	}

	@Test
	void givesUpAsBusyAfterTheSecondTry() {
		replies.add(OVERLOADED);
		assertEquals(Reason.BUSY, failure());
		assertEquals(2, paths.size());
	}

	@Test
	void tellsTheDailyLimitFromTheMinuteLimitAndDoesNotRetryEither() {
		replies.add(limit("GenerateRequestsPerDayPerProjectPerModel-FreeTier"));
		assertEquals(Reason.DAILY_LIMIT, failure());
		assertEquals(1, paths.size());
		replies.set(0, limit("GenerateRequestsPerMinutePerProjectPerModel-FreeTier"));
		assertEquals(Reason.BUSY, failure());
		replies.set(0, new Reply(429, "")); // Google sometimes gives no details
		assertEquals(Reason.BUSY, failure());
		assertEquals(3, paths.size());
	}

	@Test
	void aRefusedRequestIsNotRepeated() {
		replies.add(new Reply(400, "{}"));
		assertEquals(Reason.FAILED, failure());
		assertEquals(1, paths.size());
	}

	@Test
	void theAssistantUsesItsOwnModelFirstAndTheSharedOneAsBackup() {
		assertEquals(List.of("main-model", "backup-model"), new GeminiAssistantModel(gemini(), "main-model", "embed").names());
		assertEquals(List.of("backup-model"), new GeminiAssistantModel(gemini(), "backup-model", "embed").names());
		assertEquals(List.of("backup-model"), new GeminiAssistantModel(gemini(), " ", "embed").names());
	}

	@Test
	void theAppGetsACodeItCanTranslate() {
		Map<String, Object> body = new GlobalExceptionHandler().handleBadRequest(new AiModelException(Reason.DAILY_LIMIT)).getBody();
		assertEquals("ASSISTANT_DAILY_LIMIT", body.get("code"));
	}
}
