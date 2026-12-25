package com.tazatokri.ai;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.http.HttpTimeoutException;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import com.tazatokri.common.BadRequestException;
import com.tazatokri.common.LogScrubber;

@Component
public class GeminiProvider {

	public static final Set<String> SUPPORTED_MIME_TYPES = Set.of(
			"image/jpeg",
			"image/png",
			"image/webp");

	private static final Logger log = LoggerFactory.getLogger(GeminiProvider.class);
	private static final String GOOGLE = "https://generativelanguage.googleapis.com";
	private static final int MAX_TRIES = 2;

	private final boolean enabled;
	private final String apiKey;
	private final String model;
	private final long maxUploadBytes;
	private final ObjectMapper objectMapper;
	private final String baseUrl;
	private final Duration retryWait;
	private volatile HttpClient httpClient;

	@Autowired
	public GeminiProvider(
			@Value("${app.gemini.enabled:false}") boolean enabled,
			@Value("${app.gemini.api-key:}") String apiKey,
			@Value("${app.gemini.model:gemini-4-hydrogen}") String model,
			@Value("${app.gemini.max-upload-bytes:5242880}") long maxUploadBytes,
			ObjectMapper objectMapper) {
		this(enabled, apiKey, model, maxUploadBytes, objectMapper, GOOGLE, Duration.ofMillis(1500));
	}

	/** For tests: another address than Google's, and a shorter wait before the second try. */
	public GeminiProvider(boolean enabled, String apiKey, String model, long maxUploadBytes, ObjectMapper objectMapper,
			String baseUrl, Duration retryWait) {
		this.enabled = enabled;
		this.apiKey = apiKey != null ? apiKey.trim() : "";
		this.model = (model == null || model.isBlank()) ? "gemini-4-hydrogen" : model.trim();
		this.maxUploadBytes = maxUploadBytes > 0 ? maxUploadBytes : 5242880L;
		this.objectMapper = objectMapper;
		this.baseUrl = baseUrl;
		this.retryWait = retryWait;
	}

	private HttpClient client() {
		HttpClient c = this.httpClient;
		if (c == null) {
			c = HttpClient.newBuilder()
					.connectTimeout(Duration.ofSeconds(10))
					.build();
			this.httpClient = c;
		}
		return c;
	}

	public boolean isEnabled() {
		return enabled;
	}

	public boolean isConfigured() {
		return enabled && !apiKey.isBlank();
	}

	public String getModel() {
		return model;
	}

	public long getMaxUploadBytes() {
		return maxUploadBytes;
	}

	public void validateUpload(String mimeType, long sizeBytes) {
		if (sizeBytes <= 0) {
			throw new BadRequestException("Uploaded file is empty.");
		}
		if (sizeBytes > maxUploadBytes) {
			throw new BadRequestException("Uploaded file exceeds the maximum allowed size of "
					+ (maxUploadBytes / (1024 * 1024)) + " MB.");
		}
		String normalizedMime = mimeType == null ? "" : mimeType.trim().toLowerCase();
		if (!SUPPORTED_MIME_TYPES.contains(normalizedMime)) {
			throw new BadRequestException("Unsupported file type: " + mimeType
					+ ". Allowed formats: JPEG, PNG and WebP.");
		}
	}

	/**
	 * Phase 5.7: sends a full generateContent request (chat turns, system instruction, tool declarations) to the
	 * given model and returns Gemini's raw answer. Used by the assistant; the key never leaves the server.
	 * A temporary Google error (5xx) is tried once more after a short wait.
	 */
	public JsonNode generateRaw(String modelName, Map<String, Object> payload) {
		return post(modelName, "generateContent", payload);
	}

	/** One vector per text, in the same order. Texts that mean nearly the same get vectors that point the same way. */
	public List<float[]> embed(String modelName, List<String> texts) {
		List<Map<String, Object>> requests = texts.stream().map(t -> Map.<String, Object>of(
				"model", "models/" + modelName,
				"content", Map.of("parts", List.of(Map.of("text", t))))).toList();
		JsonNode reply = post(modelName, "batchEmbedContents", Map.of("requests", requests));
		List<float[]> out = new ArrayList<>();
		for (JsonNode e : reply.path("embeddings")) {
			JsonNode values = e.path("values");
			float[] v = new float[values.size()];
			for (int i = 0; i < v.length; i++) v[i] = (float) values.get(i).asDouble();
			out.add(v);
		}
		if (out.size() != texts.size()) throw new AiModelException(AiModelException.Reason.FAILED);
		return out;
	}

	private JsonNode post(String modelName, String method, Map<String, Object> payload) {
		if (!isConfigured()) {
			throw new BadRequestException("The assistant is switched off.");
		}
		try {
			HttpRequest request = HttpRequest.newBuilder(
					URI.create(baseUrl + "/v1beta/models/" + modelName + ":" + method))
					// The model "thinks" before it answers; on the free tier one step can take over 30 seconds.
					.timeout(Duration.ofSeconds(60))
					.header("Content-Type", "application/json")
					.header("x-goog-api-key", apiKey)
					.POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(payload)))
					.build();
			for (int attempt = 1;; attempt++) {
				HttpResponse<String> response = client().send(request, HttpResponse.BodyHandlers.ofString());
				int status = response.statusCode();
				if (status >= 200 && status < 300) {
					return objectMapper.readTree(response.body());
				}
				log.warn("Gemini {} answered HTTP {} (try {}): {}", modelName, status, attempt, errorText(response.body()));
				if (status >= 500 && attempt < MAX_TRIES) {
					Thread.sleep(retryWait.toMillis());
					continue;
				}
				throw new AiModelException(reason(status, response.body()));
			}
		} catch (BadRequestException e) {
			throw e;
		} catch (HttpTimeoutException e) {
			log.warn("Gemini {} did not answer in time", modelName);
			throw new AiModelException(AiModelException.Reason.TOO_SLOW);
		} catch (InterruptedException e) {
			Thread.currentThread().interrupt();
			throw new AiModelException(AiModelException.Reason.FAILED);
		} catch (Exception e) {
			log.warn("Gemini {} could not be used: {}", modelName, e.getClass().getSimpleName());
			throw new AiModelException(AiModelException.Reason.FAILED);
		}
	}

	private static AiModelException.Reason reason(int status, String body) {
		if (status == 429) {
			// Google names the limit that was reached, e.g. "GenerateRequestsPerDayPerProjectPerModel-FreeTier".
			return body != null && body.contains("PerDay") ? AiModelException.Reason.DAILY_LIMIT : AiModelException.Reason.BUSY;
		}
		return status >= 500 ? AiModelException.Reason.BUSY : AiModelException.Reason.FAILED;
	}

	/** Google's own error text for the server log, shortened and without our key. */
	private String errorText(String body) {
		if (body == null) return "";
		String text = body.replace(apiKey, "[key]").replaceAll("\\s+", " ").trim();
		return LogScrubber.scrub(text.length() > 600 ? text.substring(0, 600) : text);
	}

	static String stripMarkdownFences(String text) {
		String trimmed = text.trim();
		if (trimmed.startsWith("```")) {
			int firstNewline = trimmed.indexOf('\n');
			if (firstNewline > 0) {
				trimmed = trimmed.substring(firstNewline + 1);
			}
			if (trimmed.endsWith("```")) {
				trimmed = trimmed.substring(0, trimmed.length() - 3);
			}
		}
		return trimmed.trim();
	}
}
