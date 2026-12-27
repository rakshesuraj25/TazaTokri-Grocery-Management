package com.tazatokri.user;

import java.time.LocalDate;
import java.util.Set;

import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor
public class UserResponse {
	
	private Long id;
	
	private String fullName;
	
	private String phone;
	
	private String email;
	
	private Set<Role> roles;

	/** The profile picture: a vegetable, "photo-…" for an own photo, or null. */
	private String avatar;

	private LocalDate memberSince;

	public static UserResponse of(User user) {
		return new UserResponse(user.getId(), user.getFullName(), user.getPhone(), user.getEmail(), user.getRoles(),
				user.getAvatar(), user.getCreatedAt() == null ? null : user.getCreatedAt().toLocalDate());
	}
}
