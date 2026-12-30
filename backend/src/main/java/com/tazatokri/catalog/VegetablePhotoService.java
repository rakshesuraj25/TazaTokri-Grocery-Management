package com.tazatokri.catalog;

import java.io.IOException;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import com.tazatokri.common.BadRequestException;
import com.tazatokri.common.ResourceNotFoundException;

/** The shop's own photos of vegetables. A new photo takes the place of the old one and is in the shop at once. */
@Service
public class VegetablePhotoService {

	private static final String ADDRESS = "/api/public/vegetables/";
	private static final String VERSION = "/photo?v=";

	/** The website sends about 80 KB. */
	private static final int MAX_BYTES = 200 * 1024;

	private final VegetablePhotoRepository photos;
	private final VegetableRepository vegetables;
	private final CatalogCache catalogCache;

	public VegetablePhotoService(VegetablePhotoRepository photos, VegetableRepository vegetables,
			CatalogCache catalogCache) {
		this.photos = photos;
		this.vegetables = vegetables;
		this.catalogCache = catalogCache;
	}

	/** True when a vegetable's photo address is one that {@link #save} made. */
	static boolean isOwnPhoto(String imageUrl) {
		return imageUrl != null && imageUrl.startsWith(ADDRESS);
	}

	@Transactional
	public VegetableResponse save(Long id, MultipartFile file) throws IOException {
		if (file.getSize() > MAX_BYTES) {
			throw new BadRequestException("This photo is too big. Please choose it again.");
		}
		byte[] image = file.getBytes();
		boolean jpeg = image.length > 3 && image[0] == (byte) 0xFF && image[1] == (byte) 0xD8 && image[2] == (byte) 0xFF;
		if (!jpeg) {
			throw new BadRequestException("The app cannot show this photo. Please choose another one.");
		}
		Vegetable v = load(id);
		VegetablePhoto photo = photos.findById(id).orElse(null);
		if (photo == null) {
			photos.save(new VegetablePhoto(id, image, isOwnPhoto(v.getImageUrl()) ? null : v.getImageUrl()));
		} else {
			photo.replace(image);
		}
		// The time makes the address new for every photo, so no phone shows an old one. The website also reads the day
		// of the photo from it.
		v.setImageUrl(ADDRESS + id + VERSION + System.currentTimeMillis());
		catalogCache.changed();
		return VegetableResponse.from(v);
	}

	@Transactional
	public VegetableResponse remove(Long id) {
		Vegetable v = load(id);
		VegetablePhoto photo = photos.findById(id).orElseThrow(VegetablePhotoService::none);
		v.setImageUrl(photo.getLinkBefore());
		photos.delete(photo);
		catalogCache.changed();
		return VegetableResponse.from(v);
	}

	@Transactional(readOnly = true)
	public byte[] read(Long id) {
		return photos.findById(id).map(VegetablePhoto::getImage).orElseThrow(VegetablePhotoService::none);
	}

	private Vegetable load(Long id) {
		return vegetables.findWithDetailsById(id)
				.orElseThrow(() -> new ResourceNotFoundException("Vegetable not found: " + id));
	}

	private static ResourceNotFoundException none() {
		return new ResourceNotFoundException("There is no photo");
	}
}
