package com.tazatokri.user;

import java.io.IOException;
import java.time.Duration;

import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

/** Own photos on the profile page. The browser has already cut them out and made them small. */
@RestController
public class ProfilePhotoController {

	private final ProfilePhotoService photos;

	public ProfilePhotoController(ProfilePhotoService photos) {
		this.photos = photos;
	}

	@PostMapping(value = "/api/account/photo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
	@PreAuthorize("isAuthenticated()")
	public UserResponse save(@RequestParam("photo") MultipartFile photo, Authentication auth) throws IOException {
		return photos.save(auth.getName(), photo);
	}

	@GetMapping("/api/account/photo")
	@PreAuthorize("isAuthenticated()")
	public ResponseEntity<byte[]> own(Authentication auth) {
		return jpeg(photos.own(auth.getName()));
	}

	@GetMapping("/api/owner/team/{id}/photo")
	@PreAuthorize("hasRole('OWNER')")
	public ResponseEntity<byte[]> ofTeamMember(@PathVariable Long id) {
		return jpeg(photos.ofTeamMember(id));
	}

	/** The website asks under a new address after every new photo, so a browser may keep it, for this login only. */
	private static ResponseEntity<byte[]> jpeg(byte[] photo) {
		return ResponseEntity.ok()
				.cacheControl(CacheControl.maxAge(Duration.ofDays(30)).cachePrivate())
				.varyBy(HttpHeaders.AUTHORIZATION)
				.contentType(MediaType.IMAGE_JPEG)
				.body(photo);
	}
}
