package com.tazatokri.catalog;

import java.io.IOException;
import java.time.Duration;

import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

/** The shop's own photos of vegetables: the team takes them, everybody sees them. */
@RestController
public class VegetablePhotoController {

	private final VegetablePhotoService photos;

	public VegetablePhotoController(VegetablePhotoService photos) {
		this.photos = photos;
	}

	@PostMapping(value = "/api/vegetables/{id}/photo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
	@PreAuthorize("hasAnyRole('OWNER','STAFF')")
	public VegetableResponse save(@PathVariable Long id, @RequestParam("photo") MultipartFile photo) throws IOException {
		return photos.save(id, photo);
	}

	@DeleteMapping("/api/vegetables/{id}/photo")
	@PreAuthorize("hasAnyRole('OWNER','STAFF')")
	public VegetableResponse remove(@PathVariable Long id) {
		return photos.remove(id);
	}

	/** Every new photo gets a new address, so a phone may keep this one and does not load it again on each visit. */
	@GetMapping("/api/public/vegetables/{id}/photo")
	public ResponseEntity<byte[]> read(@PathVariable Long id) {
		return ResponseEntity.ok()
				.cacheControl(CacheControl.maxAge(Duration.ofDays(30)).cachePublic())
				.contentType(MediaType.IMAGE_JPEG)
				.body(photos.read(id));
	}
}
