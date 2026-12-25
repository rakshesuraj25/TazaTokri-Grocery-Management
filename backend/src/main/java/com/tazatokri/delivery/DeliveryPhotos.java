package com.tazatokri.delivery;

import java.util.List;

import com.tazatokri.common.BadRequestException;
import com.tazatokri.common.InvalidOrderStateException;
import com.tazatokri.common.ResourceNotFoundException;
import com.tazatokri.delivery.DeliveryDtos.DeliveryEvidenceResponse;
import com.tazatokri.order.CustomerOrder;
import com.tazatokri.order.CustomerOrderRepository;
import com.tazatokri.order.OrderStatus;
import com.tazatokri.user.Role;
import com.tazatokri.user.User;

/** Photos taken at the door: saving them, and who may see them. {@link DeliveryService} opens the transaction. */
class DeliveryPhotos {

	private final DeliveryAccess access;
	private final DeliveryAttemptRepository attempts;
	private final CustomerOrderRepository orders;
	private final DeliveryEvidenceRepository evidenceRepo;
	private final ProofStorageProvider storageProvider;

	DeliveryPhotos(DeliveryAccess access, DeliveryAttemptRepository attempts, CustomerOrderRepository orders,
			DeliveryEvidenceRepository evidenceRepo, ProofStorageProvider storageProvider) {
		this.access = access;
		this.attempts = attempts;
		this.orders = orders;
		this.evidenceRepo = evidenceRepo;
		this.storageProvider = storageProvider;
	}

	/** True when photos are in use and this attempt has none. */
	boolean missingFor(DeliveryAttempt a) {
		return evidenceRepo != null && !evidenceRepo.existsByDeliveryAttemptId(a.getId());
	}

	DeliveryEvidenceResponse uploadProofPhoto(
			Long orderId,
			byte[] fileBytes,
			String originalFilename,
			String deliveryNote,
			String actorPhone) {
		if (evidenceRepo == null || storageProvider == null) {
			throw new BadRequestException("Proof of delivery storage is not configured");
		}
		User actor = access.findUser(actorPhone);
		CustomerOrder o = access.lock(orderId);
		if (o.getStatus() == OrderStatus.CANCELLED) {
			throw new InvalidOrderStateException("Cannot upload proof of delivery for a CANCELLED order");
		}

		DeliveryAttempt a = access.attemptFor(orderId, actor);
		ProofStorageProvider.StoredProofFile stored = storageProvider.storeProofImage(fileBytes);

		String cleanNote = (deliveryNote == null || deliveryNote.isBlank()) ? null : deliveryNote.trim();
		if (cleanNote != null && cleanNote.length() > 255) {
			cleanNote = cleanNote.substring(0, 255);
		}
		if (cleanNote != null) {
			a.setDeliveryNote(cleanNote);
			attempts.save(a);
		}

		String safeOriginal = null;
		if (originalFilename != null && !originalFilename.isBlank()) {
			safeOriginal = originalFilename.replaceAll("[^a-zA-Z0-9._\\-]", "_");
			if (safeOriginal.length() > 120) {
				safeOriginal = safeOriginal.substring(0, 120);
			}
		}

		DeliveryEvidence ev = new DeliveryEvidence();
		ev.setOrderId(orderId);
		ev.setDeliveryAttemptId(a.getId());
		ev.setStorageProvider(stored.storageProvider());
		ev.setStorageKey(stored.storageKey());
		ev.setOriginalFilename(safeOriginal);
		ev.setMimeType(stored.detectedMimeType());
		ev.setFileSizeBytes(stored.fileSizeBytes());
		ev.setSha256Checksum(stored.sha256Checksum());
		ev.setUploadedBy(actor.getId());
		ev.setVerificationMethod(a.getOtpVerificationMethod());
		ev.setDeliveryNote(cleanNote);
		DeliveryEvidence saved = evidenceRepo.save(ev);

		access.recordAudit(
				orderId,
				a.getId(),
				"POD_UPLOADED",
				a.getStatus().name(),
				a.getStatus().name(),
				actor,
				"Proof of delivery photo uploaded (" + stored.detectedMimeType() + ", " + stored.fileSizeBytes() + " bytes)");

		return DeliveryEvidenceResponse.from(saved);
	}

	List<DeliveryEvidenceResponse> listEvidences(Long orderId, String actorPhone) {
		if (evidenceRepo == null) {
			return List.of();
		}
		User actor = access.findUser(actorPhone);
		CustomerOrder o = orders.findWithDetailsById(orderId)
				.orElseThrow(() -> new ResourceNotFoundException("Order not found: " + orderId));
		authorizeOrderEvidenceRead(o, actor);

		return evidenceRepo.findByOrderIdOrderByIdDesc(orderId).stream()
				.map(DeliveryEvidenceResponse::from)
				.toList();
	}

	DeliveryService.LoadedProofPhoto loadEvidencePhoto(Long orderId, Long evidenceId, String actorPhone) {
		if (evidenceRepo == null || storageProvider == null) {
			throw new ResourceNotFoundException("Proof of delivery storage is not configured");
		}
		User actor = access.findUser(actorPhone);
		CustomerOrder o = orders.findWithDetailsById(orderId)
				.orElseThrow(() -> new ResourceNotFoundException("Order not found: " + orderId));
		authorizeOrderEvidenceRead(o, actor);

		DeliveryEvidence ev = evidenceRepo.findByIdAndOrderId(evidenceId, orderId)
				.orElseThrow(() -> new ResourceNotFoundException("Delivery evidence not found: " + evidenceId));
		byte[] bytes = storageProvider.loadProofImage(ev.getStorageKey());
		return new DeliveryService.LoadedProofPhoto(bytes, ev.getMimeType(), ev.getSha256Checksum());
	}

	private void authorizeOrderEvidenceRead(CustomerOrder order, User actor) {
		if (actor.getRoles().contains(Role.OWNER) || actor.getRoles().contains(Role.STAFF)) {
			return;
		}
		if (actor.getRoles().contains(Role.CUSTOMER) && order.getCustomerId().equals(actor.getId())) {
			return;
		}
		if (actor.getRoles().contains(Role.DELIVERY)) {
			boolean assignedToMe = attempts.findByOrderIdOrderByIdAsc(order.getId()).stream()
					.anyMatch(a -> a.getDeliveryUserId().equals(actor.getId()));
			if (assignedToMe) {
				return;
			}
		}
		throw new ResourceNotFoundException("Order not found: " + order.getId());
	}
}
