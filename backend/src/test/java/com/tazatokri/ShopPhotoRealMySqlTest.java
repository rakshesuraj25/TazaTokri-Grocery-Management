package com.tazatokri;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpRequest.BodyPublishers;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.HashSet;
import java.util.Set;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;

import com.tazatokri.auth.JwtService;
import com.tazatokri.user.Role;
import com.tazatokri.user.User;
import com.tazatokri.user.UserRepository;

/** The shop's own photos of vegetables and dishes, sent and read the way a browser does it, with a real server and a real database. */
class ShopPhotoRealMySqlTest {

	private static final String OWNER = "9999999999";
	private static final String STAFF = "9000000171";
	private static final String CUSTOMER = "9000000172";
	private static final String RIDER = "9000000173";
	private static final String NAME = "Photo Test Gourd";
	private static final String LINK = "https://example.com/gourd.jpg";

	private static final HttpClient HTTP = HttpClient.newHttpClient();
	private static ConfigurableApplicationContext app;
	private static JdbcTemplate db;
	private static long id;

	@BeforeAll
	static void start() {
		app = new SpringApplicationBuilder(TazatokriBackendApplication.class).run(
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
				"--app.jwt.secret=test-isolated-jwt-secret-for-tests-only-must-be-32bytes-long",
				"--app.jwt.expiration-minutes=60",
				"--app.bootstrap.owner-password=TestOwner@123");
		db = app.getBean(JdbcTemplate.class);
		cleanUp();
		person(STAFF, Role.STAFF);
		person(CUSTOMER, Role.CUSTOMER);
		person(RIDER, Role.DELIVERY);
		db.update("INSERT INTO categories (name, active) SELECT 'Photo Test', TRUE FROM DUAL "
				+ "WHERE NOT EXISTS (SELECT 1 FROM categories WHERE name = 'Photo Test')");
	}

	@BeforeEach
	void newVegetable() throws Exception {
		removeVegetable();
		String body = "{\"nameEn\":\"" + NAME + "\",\"categoryId\":" + category() + ",\"baseUnit\":\"KG\",\"imageUrl\":\"" + LINK
				+ "\",\"units\":[{\"label\":\"1 kg\",\"quantityInBaseUnit\":1,\"defaultOption\":true}]}";
		assertEquals(201, send(STAFF, "/api/vegetables", "POST", body).statusCode());
		id = db.queryForObject("SELECT id FROM vegetables WHERE name_en = ?", Long.class, NAME);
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
	void theNewestPhotoIsWhatEverybodySeesUnderANewAddress() throws Exception {
		byte[] morning = jpeg(80_000, 1);
		assertEquals(200, upload(STAFF, morning).statusCode());
		String first = address();
		assertTrue(first.matches("/api/public/vegetables/" + id + "/photo\\?v=\\d{13}"), first);

		HttpResponse<byte[]> answer = read(first);
		assertEquals(200, answer.statusCode());
		assertArrayEquals(morning, answer.body());
		assertEquals("image/jpeg", answer.headers().firstValue("Content-Type").orElseThrow());
		String cache = answer.headers().firstValue("Cache-Control").orElseThrow();
		assertTrue(cache.contains("public") && cache.contains("max-age"), cache);

		byte[] evening = jpeg(200 * 1024, 2);
		assertEquals(200, upload(STAFF, evening).statusCode());
		assertNotEquals(first, address());
		assertArrayEquals(evening, read(address()).body());
		assertEquals(1, photos());
	}

	@Test
	void withoutTheOwnPhotoTheOldLinkComesBack() throws Exception {
		upload(STAFF, jpeg(9_000, 3));
		upload(STAFF, jpeg(9_000, 4));
		assertEquals(200, send(STAFF, photoPath(), "DELETE", null).statusCode());
		assertEquals(LINK, address());
		assertEquals(0, photos());
		assertEquals(404, read("/api/public/vegetables/" + id + "/photo").statusCode());
		assertEquals(404, send(STAFF, photoPath(), "DELETE", null).statusCode());
	}

	@Test
	void savingTheVegetableFormNeverLosesOrBringsBackAnOwnPhoto() throws Exception {
		upload(STAFF, jpeg(9_000, 5));
		String own = address();
		assertEquals(200, saveForm("").statusCode());
		assertEquals(own, address());
		assertEquals(200, saveForm(LINK).statusCode());
		assertEquals(own, address());

		send(STAFF, photoPath(), "DELETE", null);
		assertEquals(200, saveForm(own).statusCode());
		assertEquals(LINK, address(), "a form that was open too long must not point to a photo that is gone");
		assertEquals(200, saveForm("").statusCode());
		assertNull(address());
	}

	@Test
	void onlyTheShopsTeamMayChangeAPhoto() throws Exception {
		assertEquals(403, upload(CUSTOMER, jpeg(5_000, 6)).statusCode());
		assertEquals(403, upload(RIDER, jpeg(5_000, 6)).statusCode());
		assertEquals(401, upload(null, jpeg(5_000, 6)).statusCode());
		assertEquals(403, send(CUSTOMER, photoPath(), "DELETE", null).statusCode());
		assertEquals(LINK, address());
	}

	@Test
	void whatIsNoSmallPhotoIsRefusedWithAClearMessage() throws Exception {
		assertRefused(upload(STAFF, "<html>not a photo</html>".getBytes(StandardCharsets.UTF_8)), "Please choose another one");
		assertRefused(upload(STAFF, new byte[0]), "Please choose another one");
		assertRefused(upload(STAFF, jpeg(3_000_000, 7)), "This photo is too big");
		assertEquals(LINK, address());
		assertFalse(photos() > 0);
	}

	@Test
	void anOwnPhotoOfADishShowsUntilTheOwnerRemovesIt() throws Exception {
		String path = "/api/owner/dishes/pohe/photo";
		assertFalse(dishPhotos().contains("pohe"), "until then the photo of the app shows");
		assertEquals(404, read("/api/public/dishes/pohe/photo").statusCode());

		byte[] first = jpeg(100_000, 8);
		assertEquals(200, upload(OWNER, path, first).statusCode());
		String address = dishPhotos().replaceAll(".*\"pohe\":\"([^\"]+)\".*", "$1");
		assertTrue(address.matches("/api/public/dishes/pohe/photo\\?v=\\d{13}"), address);
		assertArrayEquals(first, read(address).body());

		byte[] second = jpeg(100_000, 9);
		String answer = upload(OWNER, path, second).body();
		assertFalse(answer.contains(address), "a new photo gets a new address");
		assertEquals(answer, dishPhotos());
		assertArrayEquals(second, read("/api/public/dishes/pohe/photo").body());

		assertEquals(200, send(OWNER, path, "DELETE", null).statusCode());
		assertFalse(dishPhotos().contains("pohe"));
		assertEquals(404, send(OWNER, path, "DELETE", null).statusCode());
	}

	@Test
	void onlyTheOwnerChangesAPhotoOfADishThatWeKnow() throws Exception {
		String path = "/api/owner/dishes/pohe/photo";
		assertEquals(403, upload(STAFF, path, jpeg(5_000, 10)).statusCode());
		assertEquals(403, upload(CUSTOMER, path, jpeg(5_000, 10)).statusCode());
		assertEquals(401, upload(null, path, jpeg(5_000, 10)).statusCode());
		assertEquals(403, send(STAFF, path, "DELETE", null).statusCode());
		assertEquals(404, upload(OWNER, "/api/owner/dishes/no-such-dish/photo", jpeg(5_000, 10)).statusCode());
		assertRefused(upload(OWNER, path, new byte[0]), "Please choose another one");
	}

	private static String dishPhotos() throws Exception {
		HttpResponse<byte[]> answer = read("/api/public/dish-photos");
		assertEquals(200, answer.statusCode());
		return new String(answer.body(), StandardCharsets.UTF_8);
	}

	private static void assertRefused(HttpResponse<String> answer, String message) {
		assertEquals(400, answer.statusCode());
		assertTrue(answer.body().contains(message), answer.body());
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

	private static HttpResponse<String> upload(String phone, byte[] photo) throws Exception {
		return upload(phone, photoPath(), photo);
	}

	private static HttpResponse<String> upload(String phone, String path, byte[] photo) throws Exception {
		String line = "----photo-of-a-test";
		byte[] head = ("--" + line + "\r\nContent-Disposition: form-data; name=\"photo\"; filename=\"vegetable.jpg\"\r\n"
				+ "Content-Type: image/jpeg\r\n\r\n").getBytes(StandardCharsets.UTF_8);
		byte[] tail = ("\r\n--" + line + "--\r\n").getBytes(StandardCharsets.UTF_8);
		return HTTP.send(to(phone, path).header("Content-Type", "multipart/form-data; boundary=" + line)
				.POST(HttpRequest.BodyPublishers.concat(BodyPublishers.ofByteArray(head), BodyPublishers.ofByteArray(photo),
						BodyPublishers.ofByteArray(tail))).build(), HttpResponse.BodyHandlers.ofString());
	}

	private static HttpResponse<String> saveForm(String imageUrl) throws Exception {
		return send(STAFF, "/api/vegetables/" + id, "PUT",
				"{\"nameEn\":\"" + NAME + "\",\"categoryId\":" + category() + ",\"imageUrl\":\"" + imageUrl + "\"}");
	}

	private static HttpResponse<String> send(String phone, String path, String method, String body) throws Exception {
		return HTTP.send(to(phone, path).header("Content-Type", "application/json")
				.method(method, body == null ? BodyPublishers.noBody() : BodyPublishers.ofString(body)).build(),
				HttpResponse.BodyHandlers.ofString());
	}

	private static HttpResponse<byte[]> read(String path) throws Exception {
		return HTTP.send(to(null, path).GET().build(), HttpResponse.BodyHandlers.ofByteArray());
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

	private static String photoPath() {
		return "/api/vegetables/" + id + "/photo";
	}

	private static String address() {
		return db.queryForObject("SELECT image_url FROM vegetables WHERE id = ?", String.class, id);
	}

	private static int photos() {
		return db.queryForObject("SELECT COUNT(*) FROM vegetable_photos WHERE vegetable_id = ?", Integer.class, id);
	}

	private static long category() {
		return db.queryForObject("SELECT id FROM categories WHERE name = 'Photo Test'", Long.class);
	}

	private static void person(String phone, Role role) {
		User u = new User();
		u.setFullName("Made Up");
		u.setPhone(phone);
		u.setPasswordHash(app.getBean(PasswordEncoder.class).encode("OldPass123"));
		u.setRoles(new HashSet<>(Set.of(role)));
		app.getBean(UserRepository.class).save(u);
	}

	private static void removeVegetable() {
		String ids = "(SELECT id FROM vegetables WHERE name_en = '" + NAME + "')";
		db.update("DELETE FROM vegetable_photos WHERE vegetable_id IN " + ids);
		db.update("DELETE FROM vegetable_units WHERE vegetable_id IN " + ids);
		db.update("DELETE FROM vegetables WHERE name_en = '" + NAME + "'");
	}

	private static void cleanUp() {
		removeVegetable();
		db.update("DELETE FROM dish_photos WHERE dish = 'pohe'");
		db.update("DELETE FROM categories WHERE name = 'Photo Test'");
		db.update("DELETE FROM user_roles WHERE user_id IN (SELECT id FROM users WHERE phone LIKE '900000017_')");
		db.update("DELETE FROM users WHERE phone LIKE '900000017_'");
	}
}
