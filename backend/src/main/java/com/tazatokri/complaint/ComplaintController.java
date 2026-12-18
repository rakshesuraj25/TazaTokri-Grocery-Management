package com.tazatokri.complaint;

import java.io.IOException;
import java.math.BigDecimal;
import java.util.List;

import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import com.tazatokri.common.BadRequestException;
import com.tazatokri.delivery.DeliveryService;

@RestController
public class ComplaintController {

	public record ApproveRequest(BigDecimal amount, String upiReference, String note) {}

	public record RejectRequest(String note) {}

	private final ComplaintService service;

	public ComplaintController(ComplaintService service) {
		this.service = service;
	}

	// ---------- customer ----------

	@PostMapping(value = "/api/customer/orders/{orderId}/complaint", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
	@PreAuthorize("hasRole('CUSTOMER')")
	@ResponseStatus(HttpStatus.CREATED)
	public ComplaintResponse submit(@PathVariable Long orderId,
			@RequestParam("vegetableIds") List<Long> vegetableIds,
			@RequestParam("description") String description,
			@RequestParam("photo") MultipartFile photo,
			Authentication auth) {
		return service.submit(orderId, vegetableIds, description, bytes(photo), auth.getName());
	}

	@GetMapping("/api/customer/orders/{orderId}/complaint")
	@PreAuthorize("hasRole('CUSTOMER')")
	public ResponseEntity<ComplaintResponse> mine(@PathVariable Long orderId, Authentication auth) {
		return service.getForCustomer(orderId, auth.getName())
				.map(ResponseEntity::ok)
				.orElseGet(() -> ResponseEntity.noContent().build());
	}

	@GetMapping("/api/customer/orders/{orderId}/complaint/photo")
	@PreAuthorize("hasRole('CUSTOMER')")
	public ResponseEntity<byte[]> myPhoto(@PathVariable Long orderId, Authentication auth) {
		return photo(service.photoForCustomer(orderId, auth.getName()));
	}

	// ---------- shop ----------

	@GetMapping("/api/staff/complaints")
	@PreAuthorize("hasAnyRole('OWNER','STAFF')")
	public List<ComplaintResponse> list(@RequestParam(value = "status", required = false) OrderComplaint.Status status) {
		return service.list(status);
	}

	@GetMapping("/api/staff/complaints/{id}/photo")
	@PreAuthorize("hasAnyRole('OWNER','STAFF')")
	public ResponseEntity<byte[]> shopPhoto(@PathVariable Long id) {
		return photo(service.photoForShop(id));
	}

	@PostMapping("/api/staff/complaints/{id}/approve")
	@PreAuthorize("hasAnyRole('OWNER','STAFF')")
	public ComplaintResponse approve(@PathVariable Long id, @RequestBody ApproveRequest req, Authentication auth) {
		return service.approve(id, req.amount(), req.upiReference(), req.note(), auth.getName());
	}

	@PostMapping("/api/staff/complaints/{id}/reject")
	@PreAuthorize("hasAnyRole('OWNER','STAFF')")
	public ComplaintResponse reject(@PathVariable Long id, @RequestBody RejectRequest req, Authentication auth) {
		return service.reject(id, req.note(), auth.getName());
	}

	private static byte[] bytes(MultipartFile file) {
		if (file == null || file.isEmpty()) {
			throw new BadRequestException("A photo of the problem is required");
		}
		try {
			return file.getBytes();
		} catch (IOException e) {
			throw new BadRequestException("Failed to read the uploaded photo");
		}
	}

	private static ResponseEntity<byte[]> photo(DeliveryService.LoadedProofPhoto loaded) {
		return ResponseEntity.ok()
				.cacheControl(CacheControl.noStore().mustRevalidate())
				.header("X-Content-Type-Options", "nosniff")
				.contentType(MediaType.parseMediaType(loaded.mimeType()))
				.body(loaded.bytes());
	}
}
