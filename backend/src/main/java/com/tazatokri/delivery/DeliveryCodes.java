package com.tazatokri.delivery;

import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.time.LocalDateTime;
import java.util.List;
import java.util.function.BiConsumer;

import org.springframework.security.crypto.password.PasswordEncoder;

import com.tazatokri.common.BadRequestException;
import com.tazatokri.common.InvalidOrderStateException;
import com.tazatokri.common.ResourceNotFoundException;
import com.tazatokri.delivery.DeliveryDtos.OtpIssueResponse;
import com.tazatokri.delivery.DeliveryDtos.OtpVerifyResponse;
import com.tazatokri.notification.WhatsAppCloudApiProvider;
import com.tazatokri.order.CustomerOrder;
import com.tazatokri.order.OrderStatus;
import com.tazatokri.user.User;
import com.tazatokri.user.UserRepository;

/**
 * The customer's delivery code: making it, checking it, and the shop's exception without a code.
 * Only a hash of a code is stored. {@link DeliveryService} opens the transaction for every method here.
 */
class DeliveryCodes {

	private static final SecureRandom SECURE_RANDOM = new SecureRandom();

	private final DeliveryAccess access;
	private final DeliveryAttemptRepository attempts;
	private final UserRepository users;
	private final DeliveryOtpRepository otpRepo;
	private final PasswordEncoder passwordEncoder;
	private final WhatsAppCloudApiProvider whatsappProvider;
	private final int otpTtlMinutes;
	private final int otpMaxAttempts;

	/** Set only by tests, to read a new code. Codes never go into logs or answers to the shop. */
	private BiConsumer<Long, String> testListener;
	private byte[] key = randomKey();

	DeliveryCodes(DeliveryAccess access, DeliveryAttemptRepository attempts, UserRepository users,
			DeliveryOtpRepository otpRepo, PasswordEncoder passwordEncoder, WhatsAppCloudApiProvider whatsappProvider,
			int otpTtlMinutes, int otpMaxAttempts) {
		this.access = access;
		this.attempts = attempts;
		this.users = users;
		this.otpRepo = otpRepo;
		this.passwordEncoder = passwordEncoder;
		this.whatsappProvider = whatsappProvider;
		this.otpTtlMinutes = otpTtlMinutes > 0 ? otpTtlMinutes : 30;
		this.otpMaxAttempts = otpMaxAttempts > 0 ? otpMaxAttempts : 5;
	}

	/** False in the few tests that run without codes. */
	boolean inUse() {
		return otpRepo != null;
	}

	void setTestListener(BiConsumer<Long, String> listener) {
		this.testListener = listener;
	}

	/** Makes the customer's codes, so that the same code can be shown again although only its hash is stored. */
	void setKey(byte[] key) {
		this.key = key;
	}

	/**
	 * The code for the customer's order page. Looking again, or on a second phone, shows the same code until it runs out
	 * or is locked: the rider may be typing it. {@code fresh} is the customer asking for another one.
	 */
	DeliveryDtos.CustomerDeliveryOtpResponse issueCustomerOtp(Long orderId, String customerPhone, boolean fresh) {
		if (otpRepo == null || passwordEncoder == null) {
			throw new BadRequestException("OTP service is not configured");
		}
		User customer = access.findUser(customerPhone);
		CustomerOrder o = access.lock(orderId);
		if (!o.getCustomerId().equals(customer.getId())) {
			throw new ResourceNotFoundException("Order not found: " + orderId);
		}
		if (o.getStatus() != OrderStatus.OUT_FOR_DELIVERY) {
			throw new InvalidOrderStateException("A delivery code is available once your order is out for delivery");
		}
		DeliveryAttempt a = attempts.findFirstByOrderIdAndStatusIn(orderId, DeliveryAccess.ACTIVE)
				.orElseThrow(() -> new InvalidOrderStateException("Delivery attempt is not active"));
		if (a.isOtpVerified()) {
			throw new BadRequestException("Delivery is already verified for order #" + orderId);
		}
		if (!fresh) {
			var shown = sameCodeAgain(a);
			if (shown != null) return shown;
		}
		invalidateActiveOtps(orderId);
		LocalDateTime expiresAt = LocalDateTime.now().plusMinutes(otpTtlMinutes).truncatedTo(ChronoUnit.SECONDS);
		String rawOtp = customerCode(a, expiresAt);
		save(a, rawOtp, expiresAt, "CUSTOMER_APP", customer);
		access.recordAudit(orderId, a.getId(), "OTP_ISSUED", a.getStatus().name(), a.getStatus().name(), customer,
				"6-digit OTP shown in customer app (expires at " + expiresAt + ")");
		return new DeliveryDtos.CustomerDeliveryOtpResponse(orderId, rawOtp, expiresAt, otpMaxAttempts);
	}

	OtpIssueResponse issueOtp(Long orderId, String actorPhone) {
		if (otpRepo == null || passwordEncoder == null) {
			throw new BadRequestException("OTP service is not configured");
		}
		User actor = access.findUser(actorPhone);
		CustomerOrder o = access.lock(orderId);
		if (o.getStatus() == OrderStatus.CANCELLED) {
			throw new InvalidOrderStateException("Cannot issue OTP for a CANCELLED order");
		}
		if (o.getStatus() == OrderStatus.DELIVERED) {
			throw new InvalidOrderStateException("Order is already DELIVERED");
		}

		DeliveryAttempt a = access.attemptFor(orderId, actor);
		if (a.getStatus() != DeliveryStatus.OUT_FOR_DELIVERY && a.getStatus() != DeliveryStatus.ASSIGNED) {
			throw new InvalidOrderStateException("Delivery attempt is not active");
		}
		if (a.isOtpVerified()) {
			throw new BadRequestException("Delivery OTP is already verified for order #" + orderId);
		}

		// Without WhatsApp a new code here would reach nobody, so keep the one the customer
		// is already reading in their app instead of cancelling it.
		boolean whatsappAvailable = whatsappProvider != null && whatsappProvider.isConfiguredAndEnabled();
		if (!whatsappAvailable) {
			DeliveryOtp customerCode = otpRepo.findByOrderIdAndStatus(orderId, "ACTIVE").stream()
					.filter(x -> "CUSTOMER_APP".equals(x.getDeliveryChannel())
							&& a.getId().equals(x.getDeliveryAttemptId())
							&& x.getExpiresAt().isAfter(LocalDateTime.now()))
					.findFirst()
					.orElse(null);
			if (customerCode != null) {
				User owner = users.findById(o.getCustomerId()).orElse(null);
				return new OtpIssueResponse(
						orderId,
						a.getId(),
						customerCode.getExpiresAt(),
						customerCode.getMaxAttempts(),
						"CUSTOMER_APP",
						maskPhone(owner != null ? owner.getPhone() : ""),
						"The customer already has a delivery code in their app. Ask them to read it to you.");
			}
		}

		invalidateActiveOtps(orderId);

		String rawOtp = newCode();
		LocalDateTime expiresAt = LocalDateTime.now().plusMinutes(otpTtlMinutes);

		User customer = users.findById(o.getCustomerId()).orElse(null);
		String customerPhone = customer != null ? customer.getPhone() : "";
		String deliveryChannel = "CUSTOMER_FALLBACK";

		if (whatsappProvider != null && whatsappProvider.isConfiguredAndEnabled() && !customerPhone.isBlank()) {
			String msg = "TazaTokri Delivery OTP for Order #" + orderId + ": " + rawOtp
					+ ". Valid for " + otpTtlMinutes + " minutes. Share this code only at your doorstep.";
			var sendResult = whatsappProvider.sendTemplateOrText(customerPhone, msg);
			if (sendResult.status().name().equals("SENT")) {
				deliveryChannel = "WHATSAPP_CLOUD";
			}
		}

		save(a, rawOtp, expiresAt, deliveryChannel, actor);

		if (testListener != null) {
			testListener.accept(orderId, rawOtp);
		}

		access.recordAudit(
				orderId,
				a.getId(),
				"OTP_ISSUED",
				a.getStatus().name(),
				a.getStatus().name(),
				actor,
				"6-digit OTP issued via " + deliveryChannel + " (expires at " + expiresAt + ")");

		String maskedPhone = maskPhone(customerPhone);
		String userMessage = "WHATSAPP_CLOUD".equals(deliveryChannel)
				? "6-digit OTP sent to customer's WhatsApp (" + maskedPhone + ")."
				: "6-digit OTP generated for order #" + orderId + " (" + maskedPhone
						+ "). Ask the customer for their code or use an authorized manual exception if customer has no network.";

		return new OtpIssueResponse(
				orderId,
				a.getId(),
				expiresAt,
				otpMaxAttempts,
				deliveryChannel,
				maskedPhone,
				userMessage);
	}

	OtpVerifyResponse verifyOtp(Long orderId, String otpCode, String actorPhone) {
		if (otpRepo == null || passwordEncoder == null) {
			throw new BadRequestException("OTP service is not configured");
		}
		User actor = access.findUser(actorPhone);
		CustomerOrder o = access.lock(orderId);
		if (o.getStatus() == OrderStatus.CANCELLED) {
			throw new InvalidOrderStateException("Cannot verify OTP for a CANCELLED order");
		}
		if (o.getStatus() == OrderStatus.DELIVERED) {
			throw new InvalidOrderStateException("Order is already DELIVERED");
		}

		DeliveryAttempt a = access.attemptFor(orderId, actor);
		if (a.isOtpVerified()) {
			throw new BadRequestException("Delivery is already verified for order #" + orderId);
		}

		DeliveryOtp otp = otpRepo.findFirstByOrderIdAndStatusOrderByIdDesc(orderId, "ACTIVE")
				.orElseThrow(() -> new BadRequestException(
						"No active OTP found for order #" + orderId + ". Please issue a new OTP."));

		LocalDateTime now = LocalDateTime.now();
		if (now.isAfter(otp.getExpiresAt())) {
			otp.setStatus("EXPIRED");
			otpRepo.save(otp);
			access.recordAudit(orderId, a.getId(), "OTP_FAILED", a.getStatus().name(), a.getStatus().name(), actor, "OTP expired");
			throw new BadRequestException("Delivery OTP has expired. Please issue a new OTP.");
		}

		if (otp.getFailedAttempts() >= otp.getMaxAttempts()) {
			otp.setStatus("LOCKED");
			otpRepo.save(otp);
			throw new BadRequestException("Maximum OTP verification attempts exceeded. Please issue a new OTP.");
		}

		String cleanedCode = otpCode == null ? "" : otpCode.trim();
		if (!passwordEncoder.matches(cleanedCode, otp.getOtpHash())) {
			int nextFailed = otp.getFailedAttempts() + 1;
			otp.setFailedAttempts(nextFailed);
			int remaining = Math.max(0, otp.getMaxAttempts() - nextFailed);
			if (nextFailed >= otp.getMaxAttempts()) {
				otp.setStatus("LOCKED");
			}
			otpRepo.save(otp);
			access.recordAudit(
					orderId,
					a.getId(),
					"OTP_FAILED",
					a.getStatus().name(),
					a.getStatus().name(),
					actor,
					"Incorrect OTP attempt (" + nextFailed + "/" + otp.getMaxAttempts() + ")");
			if (remaining == 0) {
				throw new BadRequestException(
						"Incorrect OTP. Maximum attempts (" + otp.getMaxAttempts() + ") reached; OTP is now locked. Issue a new OTP.");
			}
			throw new BadRequestException(
					"Incorrect delivery OTP. " + remaining + " attempt(s) remaining.");
		}

		otp.setStatus("VERIFIED");
		otp.setVerifiedBy(actor.getId());
		otp.setVerifiedAt(now);
		otpRepo.save(otp);

		a.setOtpVerified(true);
		a.setOtpVerifiedAt(now);
		a.setOtpVerifiedBy(actor.getId());
		a.setOtpVerificationMethod("OTP");
		attempts.save(a);

		access.recordAudit(
				orderId,
				a.getId(),
				"OTP_VERIFIED",
				a.getStatus().name(),
				a.getStatus().name(),
				actor,
				"Customer OTP verified successfully");

		return new OtpVerifyResponse(
				true,
				now,
				"OTP",
				otp.getMaxAttempts() - otp.getFailedAttempts(),
				"Delivery OTP verified successfully.");
	}

	OtpVerifyResponse manualOtpOverride(Long orderId, String reason, String actorPhone) {
		User actor = access.findUser(actorPhone);
		CustomerOrder o = access.lock(orderId);
		if (o.getStatus() == OrderStatus.CANCELLED) {
			throw new InvalidOrderStateException("Cannot override OTP for a CANCELLED order");
		}
		if (o.getStatus() == OrderStatus.DELIVERED) {
			throw new InvalidOrderStateException("Order is already DELIVERED");
		}
		if (reason == null || reason.trim().length() < 10) {
			throw new BadRequestException("A detailed override reason (at least 10 characters) is required for audit.");
		}

		DeliveryAttempt a = access.attemptFor(orderId, actor);
		if (a.isOtpVerified()) {
			throw new BadRequestException("Delivery is already verified for order #" + orderId);
		}

		invalidateActiveOtps(orderId);

		LocalDateTime now = LocalDateTime.now();
		String cleanReason = reason.trim();
		if (cleanReason.length() > 255) {
			cleanReason = cleanReason.substring(0, 255);
		}

		a.setOtpVerified(true);
		a.setOtpVerifiedAt(now);
		a.setOtpVerifiedBy(actor.getId());
		a.setOtpVerificationMethod("MANUAL_OVERRIDE");
		a.setOtpOverrideReason(cleanReason);
		attempts.save(a);

		access.recordAudit(
				orderId,
				a.getId(),
				"OTP_MANUAL_OVERRIDE",
				a.getStatus().name(),
				a.getStatus().name(),
				actor,
				"Manual verification exception: " + cleanReason);

		return new OtpVerifyResponse(
				true,
				now,
				"MANUAL_OVERRIDE",
				0,
				"Manual delivery verification recorded with audit trail.");
	}

	void invalidateActiveOtps(Long orderId) {
		if (otpRepo == null) return;
		List<DeliveryOtp> activeOtps = otpRepo.findByOrderIdAndStatus(orderId, "ACTIVE");
		for (DeliveryOtp otp : activeOtps) {
			otp.setStatus("INVALIDATED");
		}
		if (!activeOtps.isEmpty()) {
			otpRepo.saveAll(activeOtps);
		}
	}

	private DeliveryDtos.CustomerDeliveryOtpResponse sameCodeAgain(DeliveryAttempt a) {
		DeliveryOtp otp = otpRepo.findFirstByOrderIdAndStatusOrderByIdDesc(a.getOrderId(), "ACTIVE").orElse(null);
		if (otp == null || !"CUSTOMER_APP".equals(otp.getDeliveryChannel())
				|| !a.getId().equals(otp.getDeliveryAttemptId())
				|| otp.getFailedAttempts() >= otp.getMaxAttempts()
				|| otp.getExpiresAt().isBefore(LocalDateTime.now().plusMinutes(1))) {
			return null;
		}
		String code = customerCode(a, otp.getExpiresAt());
		// Another key (a restart with a new secret, or a code from before this way) gives another code.
		if (!passwordEncoder.matches(code, otp.getOtpHash())) return null;
		return new DeliveryDtos.CustomerDeliveryOtpResponse(a.getOrderId(), code, otp.getExpiresAt(), otp.getMaxAttempts());
	}

	private String customerCode(DeliveryAttempt a, LocalDateTime expiresAt) {
		try {
			Mac mac = Mac.getInstance("HmacSHA256");
			mac.init(new SecretKeySpec(key, "HmacSHA256"));
			String what = "delivery-code|" + a.getOrderId() + "|" + a.getId() + "|" + expiresAt.toEpochSecond(ZoneOffset.UTC);
			long number = ByteBuffer.wrap(mac.doFinal(what.getBytes(StandardCharsets.UTF_8))).getLong();
			return String.valueOf(100000 + Long.remainderUnsigned(number, 900000));
		} catch (GeneralSecurityException e) {
			throw new IllegalStateException("HmacSHA256 is missing", e);
		}
	}

	private static byte[] randomKey() {
		byte[] random = new byte[32];
		SECURE_RANDOM.nextBytes(random);
		return random;
	}

	private static String newCode() {
		return String.valueOf(100000 + SECURE_RANDOM.nextInt(900000));
	}

	private void save(DeliveryAttempt a, String rawOtp, LocalDateTime expiresAt, String channel, User issuedBy) {
		DeliveryOtp entity = new DeliveryOtp();
		entity.setOrderId(a.getOrderId());
		entity.setDeliveryAttemptId(a.getId());
		entity.setOtpHash(passwordEncoder.encode(rawOtp));
		entity.setExpiresAt(expiresAt);
		entity.setFailedAttempts(0);
		entity.setMaxAttempts(otpMaxAttempts);
		entity.setStatus("ACTIVE");
		entity.setDeliveryChannel(channel);
		entity.setIssuedBy(issuedBy.getId());
		otpRepo.save(entity);
	}

	private static String maskPhone(String phone) {
		if (phone == null || phone.length() < 4) return "****";
		return "******" + phone.substring(phone.length() - 4);
	}
}
