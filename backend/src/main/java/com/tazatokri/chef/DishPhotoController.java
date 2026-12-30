package com.tazatokri.chef;

import java.io.IOException;
import java.time.Duration;
import java.util.Map;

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

/** The shop's own photos of dishes: the owner takes them, everybody sees them. */
@RestController
public class DishPhotoController {

	private final DishPhotoService photos;

	public DishPhotoController(DishPhotoService photos) {
		this.photos = photos;
	}

	/** The address of the own photo of every dish that has one. */
	@GetMapping("/api/public/dish-photos")
	public Map<String, String> addresses() {
		return photos.addresses();
	}

	@PostMapping(value = "/api/owner/dishes/{dish}/photo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
	@PreAuthorize("hasRole('OWNER')")
	public Map<String, String> save(@PathVariable String dish, @RequestParam("photo") MultipartFile photo)
			throws IOException {
		return photos.save(dish, photo);
	}

	@DeleteMapping("/api/owner/dishes/{dish}/photo")
	@PreAuthorize("hasRole('OWNER')")
	public Map<String, String> remove(@PathVariable String dish) {
		return photos.remove(dish);
	}

	/** Every new photo gets a new address, so a phone may keep this one and does not load it again on each visit. */
	@GetMapping("/api/public/dishes/{dish}/photo")
	public ResponseEntity<byte[]> read(@PathVariable String dish) {
		return ResponseEntity.ok()
				.cacheControl(CacheControl.maxAge(Duration.ofDays(30)).cachePublic())
				.contentType(MediaType.IMAGE_JPEG)
				.body(photos.read(dish));
	}
}
