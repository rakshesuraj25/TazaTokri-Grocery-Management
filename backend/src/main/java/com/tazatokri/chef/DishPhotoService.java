package com.tazatokri.chef;

import java.io.IOException;
import java.time.Duration;
import java.util.Map;
import java.util.TreeMap;
import java.util.concurrent.atomic.AtomicLong;

import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import com.tazatokri.common.ResourceNotFoundException;
import com.tazatokri.common.SmallJpeg;

/** The shop's own photos of dishes. A dish without one shows the photo that came with the app. */
@Service
public class DishPhotoService {

	/** The website sends about 120 KB. */
	private static final int MAX_BYTES = 200 * 1024;

	/** Every visit of the shop asks which dishes have an own photo, and that changes seldom. */
	private static final Duration KEEP = Duration.ofMinutes(5);

	private record Copy(Map<String, String> addresses, long madeAt) {}

	private final DishPhotoRepository photos;
	private final RecipeBook book;
	private final AtomicLong changes = new AtomicLong();
	private volatile Copy copy;

	public DishPhotoService(DishPhotoRepository photos, RecipeBook book) {
		this.photos = photos;
		this.book = book;
	}

	/** The address of the own photo of every dish that has one. */
	public Map<String, String> addresses() {
		Copy now = copy;
		if (now != null && System.nanoTime() - now.madeAt() < KEEP.toNanos()) return now.addresses();
		long before = changes.get();
		Map<String, String> addresses = new TreeMap<>();
		photos.listTaken().forEach(p -> addresses.put(p.dish(), address(p.dish(), p.takenMs())));
		// Somebody changed a photo while we were reading: use this answer once, but do not keep it.
		if (changes.get() == before) copy = new Copy(addresses, System.nanoTime());
		return addresses;
	}

	public Map<String, String> save(String dish, MultipartFile file) throws IOException {
		byte[] image = SmallJpeg.read(file, MAX_BYTES);
		book.recipe(dish); // only for a dish that we know
		photos.save(new DishPhoto(dish, image));
		return changed();
	}

	public Map<String, String> remove(String dish) {
		if (!photos.existsById(dish)) throw none();
		photos.deleteById(dish);
		return changed();
	}

	public byte[] read(String dish) {
		return photos.findById(dish).map(DishPhoto::getImage).orElseThrow(DishPhotoService::none);
	}

	/** Not in a transaction of its own: the change is already saved when the copy is thrown away. */
	private Map<String, String> changed() {
		changes.incrementAndGet();
		copy = null;
		return addresses();
	}

	private static String address(String dish, long takenMs) {
		return "/api/public/dishes/" + dish + "/photo?v=" + takenMs;
	}

	private static ResourceNotFoundException none() {
		return new ResourceNotFoundException("There is no photo");
	}
}
