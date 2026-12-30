package com.tazatokri.common;

import java.io.IOException;

import org.springframework.web.multipart.MultipartFile;

/** A photo that the website has already cut out and made small. */
public final class SmallJpeg {

	private SmallJpeg() {}

	/** The photo, when it is a JPEG and not too big; otherwise an answer that a person understands. */
	public static byte[] read(MultipartFile file, int maxBytes) throws IOException {
		if (file.getSize() > maxBytes) {
			throw new BadRequestException("This photo is too big. Please choose it again.");
		}
		byte[] photo = file.getBytes();
		boolean jpeg = photo.length > 3 && photo[0] == (byte) 0xFF && photo[1] == (byte) 0xD8 && photo[2] == (byte) 0xFF;
		if (!jpeg) {
			throw new BadRequestException("The app cannot show this photo. Please choose another one.");
		}
		return photo;
	}
}
