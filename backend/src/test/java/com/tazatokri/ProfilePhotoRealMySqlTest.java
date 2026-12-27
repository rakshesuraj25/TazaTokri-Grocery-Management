package com.tazatokri;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpRequest.BodyPublisher;
import java.net.http.HttpRequest.BodyPublishers;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.HashSet;
import java.util.Set;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;

import com.tazatokri.auth.JwtService;
import com.tazatokri.user.Role;
import com.tazatokri.user.User;
import com.tazatokri.user.UserRepository;

/** Own profile photos, sent and read the way a browser does it, with a real server and a real database. */
class ProfilePhotoRealMySqlTest {

	private static final String OWNER = "9999999999";
	private static final String STAFF = "9000000161";
	private static final String CUSTOMER = "9000000162";
	private static final String NEIGHBOUR = "9000000163";

	private static final HttpClient HTTP = HttpClient.newHttpClient();
	private static ConfigurableApplicationContext app;
	private static JdbcTemplate db;

	@BeforeAll
	static void start() {
		app = new SpringApplicationBuilder(TazatokriBackendApplication.class).run(
				// The real settings of the app, because its upload limit is a part of what is tested here.
				"--spring.config.additional-location=file:src/main/resources/application.properties",
				"--spring.datasource.url=jdbc:mysql://localhost:3307/tazatokri_phase6a3_test?createDatabaseIfNotExist=true&useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=Asia/Kolkata",
				"--spring.datasource.username=tazatokri_test",
				"--spring.datasource.password=tazatokri_test_pass",
				"--spring.flyway.enabled=true",
				"--spring.flyway.user=tazatokri_test",
				"--spring.flyway.password=tazatokri_test_pass",
				"--spring.flyway.baseline-on-migrate=false",
				"--spring.jpa.hibernate.ddl-auto=validate",
				"--server.port=0",
				"--app.storage.local-dir=${java.io.tmpdir}/tazatokri-profile-photo-test",
				"--app.jwt.secret=test-isolated-jwt-secret-for-tests-only-must-be-32bytes-long",
				"--app.jwt.expiration-minutes=60",
				"--app.bootstrap.owner-password=TestOwner@123");
		db = app.getBean(JdbcTemplate.class);
		cleanUp();
		person(STAFF, Role.STAFF);
		person(CUSTOMER, Role.CUSTOMER);
		person(NEIGHBOUR, Role.CUSTOMER);
	}

	@AfterAll
	static void stop() {
		HTTP.close();
		if (app != null && app.isActive()) {
			cleanUp();
			app.close();
		}
	}

	@Test
	void aPhotoIsSavedShownToItsPersonAndGoesAwayWithAnotherPicture() throws Exception {
		byte[] first = jpeg(20_000, 1);
		String saved = upload(CUSTOMER, first, 200);
		assertTrue(saved.matches("(?s).*\"avatar\":\"photo-[a-z0-9]+\".*"), saved);

		HttpResponse<byte[]> answer = read(CUSTOMER, "/api/account/photo");
		assertEquals(200, answer.statusCode());
		assertArrayEquals(first, answer.body());
		assertEquals("image/jpeg", answer.headers().firstValue("Content-Type").orElseThrow());
		String cache = answer.headers().firstValue("Cache-Control").orElseThrow();
		assertTrue(cache.contains("private") && !cache.contains("no-store"), cache);
		assertTrue(answer.headers().allValues("Vary").contains("Authorization"), "never shown to the next login");

		String before = avatar(CUSTOMER);
		byte[] second = jpeg(60 * 1024, 2);
		upload(CUSTOMER, second, 200);
		assertFalse(before.equals(avatar(CUSTOMER)), "a new photo gets a new address");
		assertArrayEquals(second, read(CUSTOMER, "/api/account/photo").body());
		assertEquals(1, photosOf(CUSTOMER));

		assertEquals(200, choose(CUSTOMER, "tomato"));
		assertEquals("tomato", avatar(CUSTOMER));
		assertEquals(0, photosOf(CUSTOMER));
		assertEquals(404, read(CUSTOMER, "/api/account/photo").statusCode());
		assertEquals(400, choose(CUSTOMER, "photo-abc"), "only an upload can make this name");
	}

	@Test
	void onlyTheOwnerSeesATeamPhotoAndNobodySeesACustomersPhoto() throws Exception {
		byte[] staffPhoto = jpeg(9_000, 3);
		upload(STAFF, staffPhoto, 200);
		upload(NEIGHBOUR, jpeg(9_000, 4), 200);

		assertArrayEquals(staffPhoto, read(OWNER, "/api/owner/team/" + id(STAFF) + "/photo").body());
		assertEquals(404, read(OWNER, "/api/owner/team/" + id(NEIGHBOUR) + "/photo").statusCode());
		assertEquals(403, read(STAFF, "/api/owner/team/" + id(STAFF) + "/photo").statusCode());
		assertEquals(403, read(NEIGHBOUR, "/api/owner/team/" + id(STAFF) + "/photo").statusCode());
		assertEquals(401, read(null, "/api/account/photo").statusCode());
	}

	@Test
	void whatIsNoSmallPhotoIsRefusedWithAClearMessage() throws Exception {
		assertTrue(upload(STAFF, "<html>not a photo</html>".getBytes(StandardCharsets.UTF_8), 400)
				.contains("Please choose another one"));
		assertTrue(upload(STAFF, new byte[0], 400).contains("Please choose another one"));
		// Bigger than Spring's own limit of 1 MB: a photo straight from a phone must reach the app's own check.
		assertTrue(upload(STAFF, jpeg(3_000_000, 5), 400).contains("This photo is too big"));
		assertTrue(upload(STAFF, jpeg(5_500_000, 6), 413).contains("Please choose a smaller one"));
	}

	@Test
	void aDeletedAccountLeavesNoPhoto() throws Exception {
		String phone = "9000000164";
		person(phone, Role.CUSTOMER);
		long id = id(phone);
		upload(phone, jpeg(5_000, 7), 200);
		HttpRequest delete = to(phone, "/api/account/delete").header("Content-Type", "application/json")
				.POST(BodyPublishers.ofString("{\"currentPassword\":\"OldPass123\",\"confirmation\":\"DELETE\"}")).build();
		assertEquals(200, HTTP.send(delete, HttpResponse.BodyHandlers.discarding()).statusCode());
		assertEquals(0, db.queryForObject("SELECT COUNT(*) FROM profile_photos WHERE user_id = ?", Integer.class, id));
		assertEquals(1, db.queryForObject("SELECT COUNT(*) FROM users WHERE id = ? AND avatar IS NULL", Integer.class, id));
	}

	/** Starts like every JPEG; the rest is different for every number. */
	private static byte[] jpeg(int size, int number) {
		byte[] photo = new byte[size];
		for (int i = 0; i < size; i++) photo[i] = (byte) (i * 31 + number * 7 + i / 256);
		photo[0] = (byte) 0xFF;
		photo[1] = (byte) 0xD8;
		photo[2] = (byte) 0xFF;
		return photo;
	}

	private static String upload(String phone, byte[] photo, int expected) throws Exception {
		String line = "----photo-of-a-test";
		byte[] head = ("--" + line + "\r\nContent-Disposition: form-data; name=\"photo\"; filename=\"me.jpg\"\r\n"
				+ "Content-Type: image/jpeg\r\n\r\n").getBytes(StandardCharsets.UTF_8);
		byte[] tail = ("\r\n--" + line + "--\r\n").getBytes(StandardCharsets.UTF_8);
		BodyPublisher body = BodyPublishers.concat(BodyPublishers.ofByteArray(head), BodyPublishers.ofByteArray(photo),
				BodyPublishers.ofByteArray(tail));
		HttpResponse<String> answer = HTTP.send(to(phone, "/api/account/photo")
				.header("Content-Type", "multipart/form-data; boundary=" + line).POST(body).build(),
				HttpResponse.BodyHandlers.ofString());
		assertEquals(expected, answer.statusCode(), answer.body());
		return answer.body();
	}

	private static int choose(String phone, String picture) throws Exception {
		return HTTP.send(to(phone, "/api/account/profile").header("Content-Type", "application/json")
				.PUT(BodyPublishers.ofString("{\"avatar\":\"" + picture + "\"}")).build(),
				HttpResponse.BodyHandlers.discarding()).statusCode();
	}

	private static HttpResponse<byte[]> read(String phone, String path) throws Exception {
		return HTTP.send(to(phone, path).GET().build(), HttpResponse.BodyHandlers.ofByteArray());
	}

	private static HttpRequest.Builder to(String phone, String path) {
		HttpRequest.Builder request = HttpRequest.newBuilder(
				URI.create("http://localhost:" + app.getEnvironment().getProperty("local.server.port") + path));
		if (phone != null) {
			User u = app.getBean(UserRepository.class).findByPhone(phone).orElseThrow();
			request.header("Authorization", "Bearer " + app.getBean(JwtService.class).generateToken(u));
		}
		return request;
	}

	private static long id(String phone) {
		return db.queryForObject("SELECT id FROM users WHERE phone = ?", Long.class, phone);
	}

	private static String avatar(String phone) {
		return db.queryForObject("SELECT avatar FROM users WHERE phone = ?", String.class, phone);
	}

	private static int photosOf(String phone) {
		return db.queryForObject("SELECT COUNT(*) FROM profile_photos WHERE user_id = ?", Integer.class, id(phone));
	}

	private static void person(String phone, Role role) {
		User u = new User();
		u.setFullName("Made Up");
		u.setPhone(phone);
		u.setPasswordHash(app.getBean(PasswordEncoder.class).encode("OldPass123"));
		u.setRoles(new HashSet<>(Set.of(role)));
		app.getBean(UserRepository.class).save(u);
	}

	private static void cleanUp() {
		String ids = "(SELECT id FROM users WHERE phone LIKE '900000016_')";
		db.update("DELETE FROM profile_photos WHERE user_id IN " + ids);
		db.update("DELETE FROM user_roles WHERE user_id IN " + ids);
		db.update("DELETE FROM users WHERE phone LIKE '900000016_'");
	}
}
