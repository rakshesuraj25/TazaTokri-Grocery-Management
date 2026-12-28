package com.tazatokri.push;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyPair;
import java.security.MessageDigest;
import java.security.interfaces.ECPrivateKey;
import java.security.interfaces.ECPublicKey;
import java.time.Clock;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;
import java.util.function.Function;
import java.util.function.Supplier;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import com.tazatokri.common.BadRequestException;
import com.tazatokri.common.ResourceNotFoundException;
import com.tazatokri.order.CustomerOrder;
import com.tazatokri.order.OrderPaymentMethod;
import com.tazatokri.order.OrderStatus;
import com.tazatokri.user.Role;
import com.tazatokri.user.User;
import com.tazatokri.user.UserRepository;

import jakarta.annotation.PreDestroy;
import tools.jackson.databind.ObjectMapper;

/**
 * Alerts on phones that switched them on: new orders for the shop, order steps for the customer, deliveries for the
 * rider. An alert is only a hint. It is sent after the order is saved, in the background, and a failed alert never stops an order.
 */
@Service
public class PushService {

	private static final Logger log = LoggerFactory.getLogger(PushService.class);
	private static final int DEVICES_PER_PERSON = 5;
	private static final Set<Role> SHOP = Set.of(Role.OWNER, Role.STAFF);
	private static final Set<Role> OWNER_ONLY = Set.of(Role.OWNER);
	private static final Duration SHOP_KEEP = Duration.ofHours(1);
	/** Somebody cannot log in until the owner acts, so this one may arrive later too. */
	private static final Duration CODE_KEEP = Duration.ofHours(12);
	private static final Duration CUSTOMER_KEEP = Duration.ofHours(4);
	private static final Duration RIDER_KEEP = Duration.ofHours(4);

	record Alert(String title, String body, String url, String tag) {}

	private final PushSubscriptionRepository subscriptions;
	private final PushKeysRepository keys;
	private final PushSender sender;
	private final UserRepository users;
	private final ObjectMapper json;
	private final Clock clock;
	/** One quiet worker; when 200 alerts are waiting, newer ones are dropped rather than slowing the shop. */
	private final ExecutorService worker = new ThreadPoolExecutor(1, 1, 30, TimeUnit.SECONDS,
			new LinkedBlockingQueue<>(200), r -> {
				Thread t = new Thread(r, "phone-alerts");
				t.setDaemon(true);
				return t;
			});

	public PushService(PushSubscriptionRepository subscriptions, PushKeysRepository keys, PushSender sender,
			UserRepository users, ObjectMapper json, Clock clock) {
		this.subscriptions = subscriptions;
		this.keys = keys;
		this.sender = sender;
		this.users = users;
		this.json = json;
		this.clock = clock;
	}

	@PreDestroy
	void stop() {
		worker.shutdown();
	}

	// ---------- switching on and off ----------

	/** The public half of our key. The phone needs it to accept alerts from this app only. */
	@Transactional
	public String publicKey() {
		return keys().getPublicKey();
	}

	private PushKeys keys() {
		return keys.findById(PushKeys.ONLY_ID).orElseGet(() -> {
			KeyPair pair = WebPushCrypto.newKeyPair();
			keys.insertIfMissing(WebPushCrypto.b64(WebPushCrypto.publicBytes((ECPublicKey) pair.getPublic())),
					WebPushCrypto.b64(WebPushCrypto.privateBytes((ECPrivateKey) pair.getPrivate())),
					LocalDateTime.now(clock));
			return keys.findById(PushKeys.ONLY_ID).orElseThrow();
		});
	}

	@Transactional
	public void subscribe(String phone, String endpoint, String phoneKey, String authSecret, String language,
			boolean forShop) {
		User user = user(phone);
		if (forShop && user.getRoles().stream().noneMatch(SHOP::contains)) {
			throw new BadRequestException("Shop alerts are only for the owner and staff");
		}
		if (!PushSender.allowed(endpoint)) throw new BadRequestException("This browser's alerts are not supported");
		try {
			WebPushCrypto.publicKey(WebPushCrypto.unb64(phoneKey));
			if (WebPushCrypto.unb64(authSecret).length != 16) throw new BadRequestException("Alert key is not valid");
		} catch (GeneralSecurityException | IllegalArgumentException e) {
			throw new BadRequestException("Alert key is not valid");
		}
		String hash = hash(endpoint);
		PushSubscription s = subscriptions.findByEndpointHash(hash).orElseGet(PushSubscription::new);
		// The same phone may now be used by somebody else: it belongs to the person who is signed in.
		s.setUserId(user.getId());
		s.setEndpointHash(hash);
		s.setEndpoint(endpoint);
		s.setPhoneKey(phoneKey);
		s.setAuthSecret(authSecret);
		s.setLanguage(language);
		s.setForShop(forShop);
		s.setCreatedAt(LocalDateTime.now(clock));
		subscriptions.save(s);
		List<PushSubscription> mine = subscriptions.findByUserIdOrderByIdDesc(user.getId());
		if (mine.size() > DEVICES_PER_PERSON) {
			subscriptions.deleteAll(mine.subList(DEVICES_PER_PERSON, mine.size()));
		}
	}

	@Transactional
	public void unsubscribe(String phone, String endpoint) {
		subscriptions.deleteMine(hash(endpoint), user(phone).getId());
	}

	/** One alert to this phone, so its owner can see that it works. */
	@Transactional(readOnly = true)
	public void test(String phone, String endpoint) {
		User me = user(phone);
		PushSubscription s = subscriptions.findByEndpointHash(hash(endpoint))
				.filter(x -> x.getUserId().equals(me.getId()))
				.orElseThrow(() -> new ResourceNotFoundException("Alerts are not switched on here"));
		String own = me.getRoles().contains(Role.DELIVERY) ? "/delivery" : "/shop/orders";
		inBackground(() -> List.of(s), to -> new Alert("TazaTokri", PushText.test(to.getLanguage()),
				to.isForShop() ? "/staff/orders" : own, "test"), Duration.ofMinutes(5));
	}

	// ---------- what is told ----------

	/** Called for every step of an order, inside the order's transaction. Never stops the order. */
	public void orderMoved(CustomerOrder order, String from, String to) {
		try {
			OrderStatus status = OrderStatus.valueOf(to);
			Long id = order.getId();
			if (status == OrderStatus.PLACED) {
				int items = order.getItems().size();
				String total = rupees(order.getEstimatedTotal());
				boolean cash = order.getPaymentMethod() == OrderPaymentMethod.COD;
				afterCommit(() -> inBackground(() -> subscriptions.findForShop(SHOP),
						s -> new Alert(PushText.newOrderTitle(s.getLanguage(), id),
								PushText.newOrderBody(s.getLanguage(), items, total, cash), "/staff/orders", "new-" + id),
						SHOP_KEEP));
				return;
			}
			// Brought back to the shop, or an online payment that was never made: nothing to tell.
			if (OrderStatus.OUT_FOR_DELIVERY.name().equals(from) && status == OrderStatus.PACKED) return;
			if (OrderStatus.PENDING_PAYMENT.name().equals(from)) return;
			if (PushText.customerBody("en", status) == null) return;
			Long customer = order.getCustomerId();
			afterCommit(() -> inBackground(() -> subscriptions.findForCustomer(customer),
					s -> new Alert(PushText.orderTitle(s.getLanguage(), id), PushText.customerBody(s.getLanguage(), status),
							"/shop/orders/" + id, "order-" + id),
					CUSTOMER_KEEP));
		} catch (RuntimeException e) {
			log.warn("Alert skipped: {}", e.getClass().getSimpleName());
		}
	}

	/**
	 * A delivery was given to this rider, or taken away again. An alert can be read on a locked phone, so it names only
	 * the order; the address is in the app. The second alert takes the place of the first.
	 */
	public void riderDelivery(Long riderId, Long orderId, boolean given) {
		afterCommit(() -> inBackground(() -> subscriptions.findForCustomer(riderId),
				s -> new Alert(PushText.riderTitle(s.getLanguage(), orderId, given),
						PushText.riderBody(s.getLanguage(), given), "/delivery", "delivery-" + orderId),
				RIDER_KEEP));
	}

	public void problemReported(Long orderId, BigDecimal amount) {
		String rupees = rupees(amount);
		afterCommit(() -> inBackground(() -> subscriptions.findForShop(SHOP),
				s -> new Alert(PushText.refundTitle(s.getLanguage(), orderId), PushText.refundBody(s.getLanguage(), rupees),
						"/staff/complaints", "problem-" + orderId),
				SHOP_KEEP));
	}

	/**
	 * Somebody waits for a one-time code. Only the owner can make one, so only the owner is told. An alert can be read on
	 * a locked phone, so it says neither who it is nor the number.
	 */
	public void codeNeeded(boolean newNumber) {
		afterCommit(() -> inBackground(() -> subscriptions.findForShop(OWNER_ONLY),
				s -> new Alert(PushText.codeTitle(s.getLanguage()), PushText.codeBody(s.getLanguage(), newNumber),
						"/staff/customer-help", "code-needed"),
				CODE_KEEP));
	}

	// ---------- sending ----------

	private static void afterCommit(Runnable job) {
		if (!TransactionSynchronizationManager.isSynchronizationActive()) {
			job.run();
			return;
		}
		TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
			@Override
			public void afterCommit() {
				job.run();
			}
		});
	}

	private void inBackground(Supplier<List<PushSubscription>> who, Function<PushSubscription, Alert> what,
			Duration keepFor) {
		try {
			worker.execute(() -> deliver(who, what, keepFor));
		} catch (RejectedExecutionException e) {
			log.warn("Too many alerts waiting; one was dropped");
		}
	}

	private void deliver(Supplier<List<PushSubscription>> who, Function<PushSubscription, Alert> what,
			Duration keepFor) {
		try {
			List<PushSubscription> to = who.get();
			if (to.isEmpty()) return;
			PushKeys ours = keys.findById(PushKeys.ONLY_ID).orElse(null);
			if (ours == null) return;
			for (PushSubscription s : to) deliver(s, what.apply(s), keepFor, ours);
		} catch (RuntimeException e) {
			log.warn("Alerts not sent: {}", e.getClass().getSimpleName());
		}
	}

	private void deliver(PushSubscription s, Alert a, Duration keepFor, PushKeys ours) {
		try {
			Map<String, String> body = new LinkedHashMap<>();
			body.put("title", a.title());
			body.put("body", a.body());
			body.put("url", a.url());
			body.put("tag", a.tag());
			PushSender.Result result = sender.send(s, json.writeValueAsString(body), keepFor, ours);
			if (result == PushSender.Result.GONE) subscriptions.deleteById(s.getId());
			if (result == PushSender.Result.FAILED) log.warn("Push service refused an alert (device {})", s.getId());
		} catch (InterruptedException e) {
			Thread.currentThread().interrupt();
		} catch (Exception e) {
			// The endpoint is a secret address of one phone, so it is never written to the log.
			log.warn("Alert not sent (device {}): {}", s.getId(), e.getClass().getSimpleName());
		}
	}

	private User user(String phone) {
		return users.findByPhone(phone).orElseThrow(() -> new ResourceNotFoundException("User not found"));
	}

	private static String rupees(BigDecimal amount) {
		return amount == null ? "0" : amount.setScale(2, RoundingMode.HALF_UP).stripTrailingZeros().toPlainString();
	}

	static String hash(String endpoint) {
		try {
			return HexFormat.of().formatHex(
					MessageDigest.getInstance("SHA-256").digest(endpoint.getBytes(StandardCharsets.UTF_8)));
		} catch (GeneralSecurityException e) {
			throw new IllegalStateException(e);
		}
	}
}
