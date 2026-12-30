package com.tazatokri.user;

import java.io.IOException;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import com.tazatokri.common.InvalidCredentialsException;
import com.tazatokri.common.ResourceNotFoundException;
import com.tazatokri.common.SmallJpeg;

/** Own photos for the profile. A customer's photo is for that customer only; the owner also sees the team's photos. */
@Service
public class ProfilePhotoService {

	/** In users.avatar this comes before a number that is new for every photo, so that no old one is shown. */
	private static final String PREFIX = "photo-";
	/** The website sends about 20 KB. The column can hold 64 KB. */
	private static final int MAX_BYTES = 60 * 1024;

	private final ProfilePhotoRepository photos;
	private final UserRepository users;

	public ProfilePhotoService(ProfilePhotoRepository photos, UserRepository users) {
		this.photos = photos;
		this.users = users;
	}

	/** True when the profile picture is an own photo and not one of our vegetables. */
	public static boolean isOwnPhoto(String avatar) {
		return avatar != null && avatar.startsWith(PREFIX);
	}

	@Transactional
	public UserResponse save(String phone, MultipartFile file) throws IOException {
		byte[] photo = SmallJpeg.read(file, MAX_BYTES);
		User user = users.findByPhone(phone).filter(User::isActive).orElseThrow(InvalidCredentialsException::new);
		photos.save(new ProfilePhoto(user.getId(), photo));
		user.setAvatar(PREFIX + Long.toString(System.currentTimeMillis(), Character.MAX_RADIX));
		return UserResponse.of(users.save(user));
	}

	@Transactional(readOnly = true)
	public byte[] own(String phone) {
		return photos.findByPhone(phone).map(ProfilePhoto::getImage).orElseThrow(ProfilePhotoService::none);
	}

	@Transactional(readOnly = true)
	public byte[] ofTeamMember(Long id) {
		return users.findById(id)
				.filter(u -> u.isWorker() || u.getRoles().contains(Role.OWNER))
				.flatMap(u -> photos.findById(u.getId()))
				.map(ProfilePhoto::getImage)
				.orElseThrow(ProfilePhotoService::none);
	}

	private static ResourceNotFoundException none() {
		return new ResourceNotFoundException("There is no photo");
	}
}
