package com.tazatokri.ai;

import java.io.IOException;

import org.springframework.http.MediaType;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import com.tazatokri.ai.AiDtos.AiStatusResponse;
import com.tazatokri.ai.AiDtos.PhotoCheckedRequest;
import com.tazatokri.ai.AiDtos.PurchaseInvoiceDraftDto;
import com.tazatokri.ai.AiDtos.QuickSaleDraftDto;
import com.tazatokri.ai.AiDtos.RawTextExtractRequest;
import com.tazatokri.common.BadRequestException;

@RestController
@RequestMapping("/api/ai")
@PreAuthorize("hasAnyRole('OWNER','STAFF')")
public class AiAssistantController {

	private final AiAssistantService service;

	public AiAssistantController(AiAssistantService service) {
		this.service = service;
	}

	@GetMapping("/status")
	public AiStatusResponse status() {
		return service.getStatus();
	}

	/** The photo is already cut to the item lines by the app. A new address, so an old app cannot send a whole bill. */
	@PostMapping(value = "/bill-photo/read", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
	public PurchaseInvoiceDraftDto readBillPhoto(@RequestParam("photo") MultipartFile photo, Authentication auth) {
		return service.readBillPhoto(readFileBytes(photo), photo.getContentType(), actor(auth));
	}

	@PostMapping("/bill-photo/{readId}/checked")
	public void billPhotoChecked(@PathVariable Long readId, @RequestBody PhotoCheckedRequest req, Authentication auth) {
		service.photoChecked(readId, req.lines(), req.right(), actor(auth));
	}

	@PostMapping(value = "/purchase-invoice/extract-text", consumes = MediaType.APPLICATION_JSON_VALUE)
	public PurchaseInvoiceDraftDto readBillText(@RequestBody RawTextExtractRequest req, Authentication auth) {
		return service.readBillText(req != null ? req.rawText() : null, actor(auth));
	}

	/** Text only: a customer's list is never sent to an outside AI. */
	@PostMapping(value = "/quick-sale/extract-text", consumes = MediaType.APPLICATION_JSON_VALUE)
	public QuickSaleDraftDto extractQuickSaleText(@RequestBody RawTextExtractRequest req, Authentication auth) {
		return service.extractQuickSaleList(req != null ? req.rawText() : null, actor(auth));
	}

	private static String actor(Authentication auth) {
		return auth != null ? auth.getName() : null;
	}

	private static byte[] readFileBytes(MultipartFile file) {
		if (file == null || file.isEmpty()) {
			return null;
		}
		try {
			return file.getBytes();
		} catch (IOException e) {
			throw new BadRequestException("Failed to read uploaded file.");
		}
	}
}
