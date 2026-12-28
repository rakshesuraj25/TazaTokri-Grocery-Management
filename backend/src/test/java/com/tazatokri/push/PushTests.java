package com.tazatokri.push;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.timeout;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyPair;
import java.security.Signature;
import java.security.interfaces.ECPrivateKey;
import java.security.interfaces.ECPublicKey;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import com.tazatokri.common.BadRequestException;
import com.tazatokri.order.CustomerOrder;
import com.tazatokri.order.OrderItem;
import com.tazatokri.order.OrderPaymentMethod;
import com.tazatokri.order.OrderStatus;
import com.tazatokri.user.Role;
import com.tazatokri.user.User;
import com.tazatokri.user.UserRepository;

import tools.jackson.databind.ObjectMapper;

/** Phone alerts: locked as the standard says, sent only to the right people, and never in the way of an order. */
class PushTests {

	private static final Clock CLOCK = Clock.fixed(Instant.parse("2026-12-25T04:00:00Z"), ZoneId.of("Asia/Kolkata"));
	private static final String PHONE = "9000000003";
	private static final String GOOGLE = "https://fcm.googleapis.com/fcm/send/test-device";

	private final PushSubscriptionRepository subscriptions = mock(PushSubscriptionRepository.class);
	private final PushKeysRepository keys = mock(PushKeysRepository.class);
	private final PushSender sender = mock(PushSender.class);
	private final UserRepository users = mock(UserRepository.class);
	private final User person = mock(User.class);
	private final PushService service = new PushService(subscriptions, keys, sender, users, new ObjectMapper(), CLOCK);

	private final KeyPair phone = WebPushCrypto.newKeyPair();
	private final String phoneKey = WebPushCrypto.b64(WebPushCrypto.publicBytes((ECPublicKey) phone.getPublic()));
	private final String secret = WebPushCrypto.b64(new byte[16]);

	@BeforeEach
	void setUp() {
		when(users.findByPhone(anyString())).thenReturn(Optional.of(person));
		when(person.getId()).thenReturn(3L);
		when(person.getRoles()).thenReturn(Set.of(Role.CUSTOMER));
		when(subscriptions.findByEndpointHash(any())).thenReturn(Optional.empty());
		when(keys.findById(1L)).thenReturn(Optional.of(new PushKeys("public", "private", LocalDateTime.now(CLOCK))));
	}

	// ---------- the two standards ----------

	/** The worked example at the end of RFC 8291. */
	@Test
	void locksTheTextExactlyAsInTheStandardsExample() throws Exception {
		byte[] body = WebPushCrypto.encrypt("When I grow up, I want to be a watermelon".getBytes(StandardCharsets.UTF_8),
				WebPushCrypto.unb64(
						"BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4"),
				WebPushCrypto.unb64("BTBZMqHH6r4Tts7J_aSIgg"),
				WebPushCrypto.publicKey(WebPushCrypto.unb64(
						"BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8")),
				WebPushCrypto.privateKey(WebPushCrypto.unb64("yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw")),
				WebPushCrypto.unb64("DGv6ra1nlYgDCS1FRnbzlw"));
		assertEquals("DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLoc"
				+ "InmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN",
				WebPushCrypto.b64(body));
	}

	@Test
	void theSignedNoteCanBeCheckedWithThePublicKey() throws Exception {
		KeyPair ours = WebPushCrypto.newKeyPair();
		ECPrivateKey again = WebPushCrypto
				.privateKey(WebPushCrypto.privateBytes((ECPrivateKey) ours.getPrivate()));
		String[] note = WebPushCrypto.signedNote("https://fcm.googleapis.com", "https://shop.example", 1_800_000_000L, again)
				.split("\\.");
		Signature s = Signature.getInstance("SHA256withECDSAinP1363Format");
		s.initVerify(WebPushCrypto.publicKey(WebPushCrypto.publicBytes((ECPublicKey) ours.getPublic())));
		s.update((note[0] + "." + note[1]).getBytes(StandardCharsets.US_ASCII));
		assertTrue(s.verify(WebPushCrypto.unb64(note[2])));
		assertEquals("{\"aud\":\"https://fcm.googleapis.com\",\"exp\":1800000000,\"sub\":\"https://shop.example\"}",
				new String(WebPushCrypto.unb64(note[1]), StandardCharsets.US_ASCII));
	}

	@Test
	void refusesAKeyThatIsNotOnTheCurve() {
		byte[] wrong = new byte[65];
		wrong[0] = 4;
		wrong[64] = 9;
		assertThrows(GeneralSecurityException.class, () -> WebPushCrypto.publicKey(wrong));
	}

	// ---------- who may switch it on ----------

	@Test
	void onlyRealPushServicesAreCalled() {
		for (String ok : List.of(GOOGLE, "https://updates.push.services.mozilla.com/wpush/v2/x",
				"https://web.push.apple.com/x", "https://wns2-par02p.notify.windows.com/w/?token=x")) {
			assertTrue(PushSender.allowed(ok), ok);
		}
		for (String bad : List.of("http://fcm.googleapis.com/x", "https://localhost/x", "https://169.254.169.254/latest",
				"https://fcm.googleapis.com.example.com/x", "https://user@fcm.googleapis.com/x",
				"https://fcm.googleapis.com:8080/x", "https://evilnotify.windows.com.example/x", "not a url", "")) {
			assertFalse(PushSender.allowed(bad), bad);
		}
		assertThrows(BadRequestException.class,
				() -> service.subscribe(PHONE, "https://localhost/x", phoneKey, secret, "en", false));
		verify(subscriptions, never()).save(any());
	}

	@Test
	void customersCannotSwitchOnShopAlerts() {
		assertThrows(BadRequestException.class, () -> service.subscribe(PHONE, GOOGLE, phoneKey, secret, "mr", true));
		when(person.getRoles()).thenReturn(Set.of(Role.STAFF));
		service.subscribe(PHONE, GOOGLE, phoneKey, secret, "mr", true);
		ArgumentCaptor<PushSubscription> saved = ArgumentCaptor.forClass(PushSubscription.class);
		verify(subscriptions).save(saved.capture());
		assertTrue(saved.getValue().isForShop());
		assertEquals("mr", saved.getValue().getLanguage());
		assertEquals(64, saved.getValue().getEndpointHash().length());
	}

	@Test
	void refusesWrongKeys() {
		assertThrows(BadRequestException.class, () -> service.subscribe(PHONE, GOOGLE, "abc", secret, "en", false));
		assertThrows(BadRequestException.class, () -> service.subscribe(PHONE, GOOGLE, phoneKey, "abc", "en", false));
	}

	// ---------- what is told, and to whom ----------

	private static PushSubscription device(String language, boolean shop) {
		PushSubscription s = new PushSubscription();
		s.setId(8L);
		s.setLanguage(language);
		s.setForShop(shop);
		return s;
	}

	private static CustomerOrder order() {
		CustomerOrder o = new CustomerOrder();
		o.setId(41L);
		o.setCustomerId(3L);
		o.setPaymentMethod(OrderPaymentMethod.COD);
		o.setEstimatedTotal(new BigDecimal("310.00"));
		o.getItems().add(new OrderItem());
		o.getItems().add(new OrderItem());
		return o;
	}

	@Test
	void theShopHearsOfANewOrderOnlyAfterItIsSaved() throws Exception {
		PushSubscription owner = device("en", true);
		when(subscriptions.findForShop(any())).thenReturn(List.of(owner));
		TransactionSynchronizationManager.initSynchronization();
		try {
			service.orderMoved(order(), null, "PLACED");
			verify(subscriptions, never()).findForShop(any());
			TransactionSynchronizationManager.getSynchronizations().forEach(TransactionSynchronization::afterCommit);
		} finally {
			TransactionSynchronizationManager.clearSynchronization();
		}
		ArgumentCaptor<String> text = ArgumentCaptor.forClass(String.class);
		verify(sender, timeout(3000)).send(any(), text.capture(), any(), any());
		assertEquals("{\"title\":\"New order #41\",\"body\":\"2 items · ₹310 · cash on delivery\","
				+ "\"url\":\"/staff/orders\",\"tag\":\"new-41\"}", text.getValue());
		verify(subscriptions, never()).findForCustomer(any());
	}

	@Test
	void onlyTheOwnerHearsThatSomebodyNeedsACode() throws Exception {
		PushSubscription owner = device("mr", true);
		when(subscriptions.findForShop(Set.of(Role.OWNER))).thenReturn(List.of(owner));
		service.codeNeeded(false);
		ArgumentCaptor<String> text = ArgumentCaptor.forClass(String.class);
		verify(sender, timeout(3000)).send(any(), text.capture(), any(), any());
		assertEquals("{\"title\":\"कोणाला तरी कोड हवा आहे\",\"body\":\"पासवर्ड विसरला. ‘ग्राहक मदत’ उघडा, कोड बनवा आणि पाठवा.\","
				+ "\"url\":\"/staff/customer-help\",\"tag\":\"code-needed\"}", text.getValue());
		verify(subscriptions, never()).findForShop(Set.of(Role.OWNER, Role.STAFF));
	}

	@Test
	void theCustomerHearsOfTheirOwnOrderInTheirLanguage() throws Exception {
		when(subscriptions.findForCustomer(3L)).thenReturn(List.of(device("mr", false)));
		service.orderMoved(order(), "PACKED", "OUT_FOR_DELIVERY");
		ArgumentCaptor<String> text = ArgumentCaptor.forClass(String.class);
		verify(sender, timeout(3000)).send(any(), text.capture(), any(), any());
		assertTrue(text.getValue().contains("तुमची ऑर्डर निघाली आहे."), text.getValue());
		assertTrue(text.getValue().contains("/shop/orders/41"));
	}

	/** The alert can be read on a locked phone, so it says which order and nothing about the customer. */
	@Test
	void theRiderHearsOfADeliveryAndWhenItIsTakenAway() throws Exception {
		when(subscriptions.findForCustomer(7L)).thenReturn(List.of(device("hi", false)));
		service.riderDelivery(7L, 41L, true);
		ArgumentCaptor<String> text = ArgumentCaptor.forClass(String.class);
		verify(sender, timeout(3000)).send(any(), text.capture(), any(), any());
		assertEquals("{\"title\":\"नई डिलीवरी, ऑर्डर #41\",\"body\":\"पता देखने के लिए ऐप खोलें।\","
				+ "\"url\":\"/delivery\",\"tag\":\"delivery-41\"}", text.getValue());

		service.riderDelivery(7L, 41L, false);
		verify(sender, timeout(3000).times(2)).send(any(), text.capture(), any(), any());
		assertTrue(text.getValue().contains("ऑर्डर #41 अब आपके पास नहीं है"), text.getValue());
	}

	@Test
	void noAlertForAnUnpaidOrderOrOneBroughtBack() throws Exception {
		service.orderMoved(order(), null, "PENDING_PAYMENT");
		service.orderMoved(order(), "PENDING_PAYMENT", "CANCELLED");
		service.orderMoved(order(), "OUT_FOR_DELIVERY", "PACKED");
		Thread.sleep(200);
		verify(subscriptions, never()).findForCustomer(any());
		verify(subscriptions, never()).findForShop(any());
	}

	@Test
	void aPhoneThatIsGoneIsForgottenAndAFailureStopsNothing() throws Exception {
		PushSubscription gone = device("en", false);
		when(subscriptions.findForCustomer(3L)).thenReturn(List.of(gone));
		when(sender.send(any(), any(), any(), any())).thenReturn(PushSender.Result.GONE);
		service.orderMoved(order(), "CONFIRMED", "PACKED");
		verify(subscriptions, timeout(3000)).deleteById(8L);

		when(subscriptions.findForCustomer(3L)).thenThrow(new IllegalStateException("database away"));
		service.orderMoved(order(), "PACKED", "OUT_FOR_DELIVERY");
		service.orderMoved(order(), "X", "NOT_A_STATUS");
	}

	@Test
	void everyStepHasWordsInThreeLanguages() {
		for (OrderStatus s : List.of(OrderStatus.CONFIRMED, OrderStatus.PACKED, OrderStatus.OUT_FOR_DELIVERY,
				OrderStatus.DELIVERED, OrderStatus.CANCELLED)) {
			assertEquals(3, Set.of(PushText.customerBody("en", s), PushText.customerBody("mr", s),
					PushText.customerBody("hi", s)).size());
		}
		for (boolean newNumber : new boolean[] { true, false }) {
			assertEquals(3, Set.of(PushText.codeBody("en", newNumber), PushText.codeBody("mr", newNumber),
					PushText.codeBody("hi", newNumber)).size());
		}
		for (boolean given : new boolean[] { true, false }) {
			assertEquals(3, Set.of(PushText.riderBody("en", given), PushText.riderBody("mr", given),
					PushText.riderBody("hi", given)).size());
		}
	}
}
