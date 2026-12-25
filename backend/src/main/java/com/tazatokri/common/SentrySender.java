package com.tazatokri.common;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;
import java.util.regex.Pattern;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import tools.jackson.databind.ObjectMapper;

/**
 * Sends crash reports to Sentry over its plain HTTPS address, so no extra library is needed.
 * Personal data is removed first. The same error goes out once in 10 minutes and at most 150 reports
 * a day, which keeps us inside the free plan (about 5,000 a month). A failure here never disturbs the shop.
 */
final class SentrySender implements AutoCloseable {

	record Report(String platform, String category, String place, String correlationId, String type, String message,
			String stackText, List<StackTraceElement> stack) {}

	static final int DAILY_LIMIT = 150;
	static final Duration REPEAT_AFTER = Duration.ofMinutes(10);
	private static final int MAX_FRAMES = 40;
	private static final int MAX_REMEMBERED = 500;

	private static final Logger log = LoggerFactory.getLogger(SentrySender.class);
	private static final Pattern PHONE = Pattern.compile("(?<!\\d)(?:\\+?91[\\s-]?)?[6-9]\\d{4}[\\s-]?\\d{5}(?!\\d)");
	private static final Pattern EMAIL = Pattern.compile("[\\w.+-]+@[\\w-]+(?:\\.[\\w-]+)+");
	private static final Pattern CODE = Pattern.compile("(?<!\\d)\\d{6}(?!\\d)");
	/** Database errors quote the value that failed, for example a customer's name. */
	private static final Pattern QUOTED = Pattern.compile("'[^']*'|\"[^\"]*\"");

	private final URI address;
	private final String publicKey;
	private final String environment;
	private final ObjectMapper json = new ObjectMapper();
	private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
	private final ThreadPoolExecutor worker = new ThreadPoolExecutor(1, 1, 0, TimeUnit.SECONDS,
			new ArrayBlockingQueue<>(20), r -> {
				Thread t = new Thread(r, "sentry-sender");
				t.setDaemon(true);
				return t;
			}, new ThreadPoolExecutor.DiscardPolicy());
	private final Map<String, Instant> lastSent = new LinkedHashMap<>() {
		@Override
		protected boolean removeEldestEntry(Map.Entry<String, Instant> eldest) {
			return size() > MAX_REMEMBERED;
		}
	};
	private LocalDate day = LocalDate.EPOCH;
	private int sentToday;

	private SentrySender(URI address, String publicKey, String environment) {
		this.address = address;
		this.publicKey = publicKey;
		this.environment = environment;
	}

	/** Null when no address is set, or when it is not a Sentry address (never logged: it holds a key). */
	static SentrySender forDsn(String dsn, String environment) {
		if (dsn == null || dsn.isBlank()) return null;
		try {
			URI u = URI.create(dsn.trim());
			String key = u.getUserInfo();
			String path = u.getPath();
			int slash = path.lastIndexOf('/');
			String project = path.substring(slash + 1);
			if (key == null || key.isBlank() || u.getHost() == null || project.isBlank()) {
				throw new IllegalArgumentException("incomplete");
			}
			String port = u.getPort() > 0 ? ":" + u.getPort() : "";
			URI target = URI.create(u.getScheme() + "://" + u.getHost() + port + path.substring(0, slash)
					+ "/api/" + project + "/envelope/");
			return new SentrySender(target, key.split(":")[0], environment);
		} catch (RuntimeException e) {
			log.warn("SENTRY_DSN is not a valid Sentry address; crash reports are off");
			return null;
		}
	}

	void send(Report r) {
		try {
			if (!allowed(r, Instant.now())) return;
			String body = envelope(r);
			worker.execute(() -> post(body));
		} catch (RuntimeException e) {
			log.warn("Crash report could not be prepared ({})", e.getClass().getSimpleName());
		}
	}

	private synchronized boolean allowed(Report r, Instant now) {
		LocalDate today = LocalDate.ofInstant(now, ZoneOffset.UTC);
		if (!today.equals(day)) {
			day = today;
			sentToday = 0;
		}
		String top = r.stack().isEmpty() ? clean(r.message()) : r.stack().get(0).toString();
		String sameError = r.category() + "|" + r.type() + "|" + top;
		Instant last = lastSent.get(sameError);
		if (sentToday >= DAILY_LIMIT || (last != null && last.plus(REPEAT_AFTER).isAfter(now))) return false;
		lastSent.put(sameError, now);
		sentToday++;
		return true;
	}

	private String envelope(Report r) {
		String id = UUID.randomUUID().toString().replace("-", "");
		String now = Instant.now().toString();

		Map<String, Object> error = new LinkedHashMap<>();
		error.put("type", r.type());
		error.put("value", clean(r.message()));
		if (!r.stack().isEmpty()) error.put("stacktrace", Map.of("frames", frames(r.stack())));

		Map<String, Object> event = new LinkedHashMap<>();
		event.put("event_id", id);
		event.put("timestamp", now);
		event.put("platform", r.platform());
		event.put("level", "error");
		event.put("environment", environment);
		event.put("transaction", clean(r.place()));
		event.put("tags", Map.of("category", clean(r.category()), "correlationId", clean(r.correlationId())));
		event.put("exception", Map.of("values", List.of(error)));
		if (r.stackText() != null && !r.stackText().isBlank()) {
			event.put("extra", Map.of("stack", clean(r.stackText())));
		}
		return json.writeValueAsString(Map.of("event_id", id, "sent_at", now)) + "\n"
				+ json.writeValueAsString(Map.of("type", "event")) + "\n"
				+ json.writeValueAsString(event) + "\n";
	}

	/** Only class, method and line: no values. Sentry wants the newest call last. */
	private static List<Map<String, Object>> frames(List<StackTraceElement> stack) {
		List<Map<String, Object>> frames = new ArrayList<>();
		for (int i = Math.min(stack.size(), MAX_FRAMES) - 1; i >= 0; i--) {
			StackTraceElement e = stack.get(i);
			Map<String, Object> f = new LinkedHashMap<>();
			f.put("module", e.getClassName());
			f.put("function", e.getMethodName());
			if (e.getFileName() != null) f.put("filename", e.getFileName());
			if (e.getLineNumber() > 0) f.put("lineno", e.getLineNumber());
			f.put("in_app", e.getClassName().startsWith("com.tazatokri"));
			frames.add(f);
		}
		return frames;
	}

	static String clean(String text) {
		if (text == null) return "";
		String out = LogScrubber.scrub(text);
		out = QUOTED.matcher(out).replaceAll("'…'");
		out = EMAIL.matcher(out).replaceAll("[EMAIL]");
		out = PHONE.matcher(out).replaceAll("[PHONE]");
		return CODE.matcher(out).replaceAll("[NUMBER]");
	}

	private void post(String body) {
		try {
			HttpRequest request = HttpRequest.newBuilder(address)
					.timeout(Duration.ofSeconds(10))
					.header("Content-Type", "application/x-sentry-envelope")
					.header("X-Sentry-Auth", "Sentry sentry_version=7, sentry_client=tazatokri/1.0, sentry_key=" + publicKey)
					.POST(HttpRequest.BodyPublishers.ofString(body))
					.build();
			int status = http.send(request, HttpResponse.BodyHandlers.discarding()).statusCode();
			if (status != 200) log.warn("Sentry did not accept a crash report (status {})", status);
		} catch (InterruptedException e) {
			Thread.currentThread().interrupt();
		} catch (Exception e) {
			log.warn("Sentry could not be reached ({})", e.getClass().getSimpleName());
		}
	}

	/** Gives a report that is on its way a moment to leave before the server stops. */
	@Override
	public void close() {
		worker.shutdown();
		try {
			if (!worker.awaitTermination(3, TimeUnit.SECONDS)) worker.shutdownNow();
		} catch (InterruptedException e) {
			worker.shutdownNow();
			Thread.currentThread().interrupt();
		}
	}
}
