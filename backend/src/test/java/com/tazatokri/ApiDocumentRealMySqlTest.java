package com.tazatokri;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.TreeMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springdoc.core.customizers.OperationCustomizer;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.AnnotatedElementUtils;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.authentication.TestingAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.AuthorityUtils;
import org.springframework.security.web.FilterChainProxy;
import org.springframework.security.web.access.intercept.AuthorizationFilter;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import com.tazatokri.user.Role;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.node.ObjectNode;

/**
 * Keeps docs/api the same as the code. When an address, field or role changes, this test fails until the document is
 * written again: {@code ./mvnw test "-Dtest=ApiDocument*" "-Dmysql.tests=docker" "-Dapi.docs=write"}.
 * That is on purpose: an open tab or a phone may still run yesterday's app, so a removed address must be a choice.
 */
class ApiDocumentRealMySqlTest {

	private static final Path DOCS = Path.of("..", "docs", "api");
	private static final ObjectMapper JSON = new ObjectMapper();
	private static final List<String> METHODS = List.of("get", "post", "put", "patch", "delete");

	private static ConfigurableApplicationContext app;

	@Configuration
	static class WhoMayCall {

		private static final Pattern ROLE = Pattern.compile("'([A-Z]+)'");

		/** Adds the roles from @PreAuthorize, because they are not part of a normal API document. */
		@Bean
		OperationCustomizer roles() {
			return (operation, method) -> {
				PreAuthorize rule = AnnotatedElementUtils.findMergedAnnotation(method.getMethod(), PreAuthorize.class);
				if (rule == null) {
					rule = AnnotatedElementUtils.findMergedAnnotation(method.getBeanType(), PreAuthorize.class);
				}
				Matcher roles = ROLE.matcher(rule == null ? "" : rule.value());
				String who = String.join(", ", roles.results().map(r -> r.group(1)).sorted().toList());
				operation.addExtension("x-roles", who);
				return operation;
			};
		}
	}

	@BeforeAll
	static void start() {
		app = new SpringApplicationBuilder(TazatokriBackendApplication.class, WhoMayCall.class).run(
				"--springdoc.api-docs.enabled=true",
				"--spring.datasource.url=jdbc:mysql://localhost:3307/tazatokri_phase6a3_test?createDatabaseIfNotExist=true&useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=Asia/Kolkata",
				"--spring.datasource.username=tazatokri_test",
				"--spring.datasource.password=tazatokri_test_pass",
				"--spring.flyway.enabled=true",
				"--spring.flyway.user=tazatokri_test",
				"--spring.flyway.password=tazatokri_test_pass",
				"--spring.flyway.baseline-on-migrate=false",
				"--spring.jpa.hibernate.ddl-auto=validate",
				"--server.port=0",
				"--app.storage.local-dir=${java.io.tmpdir}/tazatokri-api-document-test",
				"--app.jwt.secret=test-isolated-jwt-secret-for-tests-only-must-be-32bytes-long",
				"--app.jwt.expiration-minutes=60",
				"--app.bootstrap.owner-password=TestOwner@123");
	}

	@AfterAll
	static void stop() {
		if (app != null) app.close();
	}

	@Test
	void theApiDocumentMatchesTheCode() throws Exception {
		// Asked inside the test without the sign-in filter; the running app has no such address.
		byte[] raw = MockMvcBuilders.webAppContextSetup((WebApplicationContext) app).build()
				.perform(get("/v3/api-docs")).andReturn().getResponse().getContentAsByteArray();
		ObjectNode doc = (ObjectNode) JSON.readTree(raw);
		doc.remove("servers");
		((ObjectNode) doc.get("info")).put("title", "TazaTokri API").put("version", "1");
		doc.get("paths").properties().forEach(path -> METHODS.forEach(method -> {
			ObjectNode op = (ObjectNode) path.getValue().get(method);
			if (op != null && op.path("x-roles").asString("").isEmpty()) {
				op.put("x-roles", fromSecurityConfig(path.getKey(), method));
			}
		}));

		same("openapi.json", JSON.writerWithDefaultPrettyPrinter().writeValueAsString(sorted(doc)) + "\n");
		same("ENDPOINTS.md", table(doc));
	}

	/** Asks the rules in SecurityConfig themselves, without calling the address. */
	private static String fromSecurityConfig(String path, String method) {
		if (allowed(path, method, null)) {
			return "everyone";
		}
		List<String> roles = Arrays.stream(Role.values()).map(Enum::name)
				.filter(role -> allowed(path, method, role)).sorted().toList();
		return roles.size() == Role.values().length ? "signed in" : String.join(", ", roles);
	}

	private static boolean allowed(String path, String method, String role) {
		MockHttpServletRequest request = new MockHttpServletRequest(method.toUpperCase(Locale.ROOT), path);
		request.setServletPath(path);
		Authentication person = role == null
				? new AnonymousAuthenticationToken("test", "nobody", AuthorityUtils.createAuthorityList("ROLE_ANONYMOUS"))
				: new TestingAuthenticationToken("test", "", "ROLE_" + role);
		AuthorizationFilter rules = app.getBean(FilterChainProxy.class).getFilters(path).stream()
				.filter(AuthorizationFilter.class::isInstance).map(AuthorizationFilter.class::cast).findFirst().orElseThrow();
		return rules.getAuthorizationManager().authorize(() -> person, request).isGranted();
	}

	private static void same(String name, String now) throws Exception {
		String text = now.replace("\r\n", "\n");
		Path file = DOCS.resolve(name);
		if ("write".equals(System.getProperty("api.docs"))) {
			Files.createDirectories(DOCS);
			Files.writeString(file, text, StandardCharsets.UTF_8);
		}
		assertTrue(Files.exists(file), "docs/api/" + name + " is missing; see the comment on this class");
		assertEquals(Files.readString(file, StandardCharsets.UTF_8).replace("\r\n", "\n"), text,
				"The API changed. If that is on purpose, write docs/api again; see the comment on this class");
	}

	/** Same order every time, so a change shows only what really changed. */
	private static Object sorted(JsonNode node) {
		if (node.isObject()) {
			Map<String, Object> out = new TreeMap<>();
			node.properties().forEach(e -> out.put(e.getKey(), sorted(e.getValue())));
			return out;
		}
		if (node.isArray()) {
			return node.valueStream().map(ApiDocumentRealMySqlTest::sorted).toList();
		}
		return node;
	}

	private static String table(JsonNode doc) {
		Map<String, StringBuilder> areas = new TreeMap<>();
		new TreeMap<>(doc.get("paths").properties().stream()
				.collect(Collectors.toMap(Map.Entry::getKey, Map.Entry::getValue)))
				.forEach((path, operations) -> METHODS.forEach(method -> {
					JsonNode op = operations.get(method);
					if (op == null) return;
					String area = op.get("tags").get(0).asString().replace("-controller", "").replace('-', ' ');
					areas.computeIfAbsent(area, a -> new StringBuilder())
							.append("| ").append(method.toUpperCase(Locale.ROOT))
							.append(" | `").append(path).append("` | ").append(op.get("x-roles").asString())
							.append(" |\n");
				}));
		StringBuilder out = new StringBuilder("""
				# API addresses

				Written by `ApiDocumentRealMySqlTest`, so do not edit it by hand. The full document with every field is
				[openapi.json](openapi.json).

				**Who** comes from the code: the roles, "signed in" (any role) or "everyone" (no sign-in). A signed-in
				customer still gets only their own things; the code behind the address checks that.
				""");
		areas.forEach((area, rows) -> out.append("\n## ").append(area)
				.append("\n\n| Method | Address | Who |\n| --- | --- | --- |\n").append(rows));
		return out.toString();
	}
}
