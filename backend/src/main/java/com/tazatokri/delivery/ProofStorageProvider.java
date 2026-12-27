package com.tazatokri.delivery;

import java.io.IOException;
import java.net.URI;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardOpenOption;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import com.tazatokri.common.BadRequestException;
import com.tazatokri.common.ResourceNotFoundException;

import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.core.checksums.RequestChecksumCalculation;
import software.amazon.awssdk.core.checksums.ResponseChecksumValidation;
import software.amazon.awssdk.core.exception.SdkException;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.http.urlconnection.UrlConnectionHttpClient;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.S3ClientBuilder;
import software.amazon.awssdk.services.s3.S3Configuration;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.model.NoSuchKeyException;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;

/** Keeps photos of deliveries and complaints: in our database, in an S3 store, or (development only) on this disk. */
@Component
public class ProofStorageProvider {

	private static final Logger log = LoggerFactory.getLogger(ProofStorageProvider.class);
	/** The database keeps small photos only: a row in TiDB may have 6 MB. The website sends less than 0.5 MB. */
	private static final long DATABASE_MAX_BYTES = 2 * 1024 * 1024;

	public record StoredProofFile(
			String storageProvider,
			String storageKey,
			String detectedMimeType,
			long fileSizeBytes,
			String sha256Checksum) {
	}

	private final String providerMode;
	private final Path localRootDir;
	private final long maxUploadBytes;
	private final String s3Bucket;
	/** Null unless photos are kept in an S3 store. */
	private final S3Client s3;
	/** Photos in the database. They still open when new ones are kept elsewhere. */
	private final StoredPhotoRepository database;

	@Autowired
	public ProofStorageProvider(
			@Value("${app.storage.provider:DATABASE}") String providerMode,
			@Value("${app.storage.local-dir:./data/private-uploads}") String localDir,
			@Value("${app.delivery.pod.max-upload-bytes:5242880}") long maxUploadBytes,
			@Value("${app.storage.s3.bucket:}") String s3Bucket,
			@Value("${app.storage.s3.endpoint:}") String s3Endpoint,
			@Value("${app.storage.s3.region:auto}") String s3Region,
			@Value("${app.storage.s3.access-key:}") String s3AccessKey,
			@Value("${app.storage.s3.secret-key:}") String s3SecretKey,
			StoredPhotoRepository photos) {
		this.providerMode = (providerMode == null || providerMode.isBlank())
				? "DATABASE"
				: providerMode.trim().toUpperCase();
		this.localRootDir = Paths.get(localDir == null || localDir.isBlank()
				? "./data/private-uploads"
				: localDir.trim()).toAbsolutePath().normalize();
		this.database = photos;
		long most = maxUploadBytes > 0 ? maxUploadBytes : 5242880L;
		this.maxUploadBytes = keepsInDatabase() ? Math.min(most, DATABASE_MAX_BYTES) : most;
		this.s3Bucket = trim(s3Bucket);
		this.s3 = switch (this.providerMode) {
			case "DATABASE", "LOCAL" -> null;
			case "S3", "R2", "S3_R2" -> buildClient(trim(s3Endpoint), trim(s3Region), trim(s3AccessKey),
					trim(s3SecretKey));
			// A typo must not silently fall back to a disk that is wiped on redeploy.
			default -> throw new IllegalStateException(
					"Unknown PHOTO_STORAGE '" + this.providerMode + "': use DATABASE, S3, R2 or LOCAL");
		};
	}

	/** Storage without a database, for tests. */
	public ProofStorageProvider(String providerMode, String localDir, long maxUploadBytes, String s3Bucket,
			String s3Endpoint) {
		this(providerMode, localDir, maxUploadBytes, s3Bucket, s3Endpoint, "auto", "", "", null);
	}

	private S3Client buildClient(String endpoint, String region, String accessKey, String secretKey) {
		if (s3Bucket.isBlank() || accessKey.isBlank() || secretKey.isBlank()) {
			throw new IllegalStateException("PHOTO_STORAGE=" + providerMode
					+ " needs S3_BUCKET, S3_ACCESS_KEY and S3_SECRET_KEY");
		}
		S3ClientBuilder builder = S3Client.builder()
				.httpClientBuilder(UrlConnectionHttpClient.builder())
				.region(Region.of(region.isBlank() ? "auto" : region))
				.credentialsProvider(StaticCredentialsProvider.create(
						AwsBasicCredentials.create(accessKey, secretKey)))
				// R2 and most S3-compatible stores reject the SDK's optional checksum trailers.
				.requestChecksumCalculation(RequestChecksumCalculation.WHEN_REQUIRED)
				.responseChecksumValidation(ResponseChecksumValidation.WHEN_REQUIRED)
				.serviceConfiguration(S3Configuration.builder()
						.pathStyleAccessEnabled(true)
						.chunkedEncodingEnabled(false)
						.build());
		if (!endpoint.isBlank()) {
			builder.endpointOverride(URI.create(endpoint));
		}
		return builder.build();
	}

	private static String trim(String value) {
		return value == null ? "" : value.trim();
	}

	private boolean keepsInDatabase() {
		return "DATABASE".equals(providerMode);
	}

	/** Reports the storage actually in use. */
	public String getProviderMode() {
		return s3 != null ? "S3" : keepsInDatabase() ? "DATABASE" : "LOCAL";
	}

	public long getMaxUploadBytes() {
		return maxUploadBytes;
	}

	/**
	 * Validates binary magic bytes (never trusts filename extension alone),
	 * enforces size limits, generates a non-guessable UUID storage key,
	 * and writes the file to private storage.
	 */
	public StoredProofFile storeProofImage(byte[] bytes) {
		return storeImage(bytes, "pod/", "Proof of delivery image");
	}

	/** Stores a validated photo under the given key prefix (for example "pod/" or "complaints/"). */
	public StoredProofFile storeImage(byte[] bytes, String keyPrefix, String label) {
		if (bytes == null || bytes.length == 0) {
			throw new BadRequestException(label + " file is empty.");
		}
		if (bytes.length > maxUploadBytes) {
			throw new BadRequestException(label + " exceeds maximum allowed size of "
					+ (maxUploadBytes / (1024 * 1024)) + " MB.");
		}

		DetectedImageFormat format = detectImageMagicBytes(bytes);
		String sha256 = sha256Hex(bytes);
		String uuid = UUID.randomUUID().toString();
		String storageKey = keyPrefix + uuid + format.extension;

		if (s3 != null) {
			try {
				s3.putObject(PutObjectRequest.builder()
						.bucket(s3Bucket)
						.key(storageKey)
						.contentType(format.mimeType)
						.build(), RequestBody.fromBytes(bytes));
			} catch (SdkException e) {
				log.error("Proof photo upload to object storage failed", e);
				throw new BadRequestException("Failed to store " + label.toLowerCase() + " securely.");
			}
		} else if (keepsInDatabase()) {
			database.save(new StoredPhoto(storageKey, bytes));
		} else {
			try {
				Path target = resolveSafeLocalPath(storageKey);
				Files.createDirectories(target.getParent());
				Files.write(target, bytes, StandardOpenOption.CREATE_NEW);
			} catch (IOException e) {
				throw new BadRequestException("Failed to store " + label.toLowerCase() + " securely.");
			}
		}

		return new StoredProofFile(
				getProviderMode(),
				storageKey,
				format.mimeType,
				bytes.length,
				sha256);
	}

	public byte[] loadProofImage(String storageKey) {
		Path target = resolveSafeLocalPath(storageKey); // also validates the key
		if (s3 != null) {
			try {
				return s3.getObjectAsBytes(GetObjectRequest.builder()
						.bucket(s3Bucket)
						.key(storageKey)
						.build()).asByteArray();
			} catch (NoSuchKeyException e) {
				// a photo from before the switch may be in the database or on disk
			} catch (SdkException e) {
				log.error("Proof photo download from object storage failed", e);
				throw new ResourceNotFoundException("Unable to read proof of delivery image");
			}
		}
		if (database != null) {
			StoredPhoto kept = database.findById(storageKey).orElse(null);
			if (kept != null) {
				return kept.getImage();
			}
		}
		if (!Files.exists(target) || !Files.isRegularFile(target)) {
			throw new ResourceNotFoundException("Proof of delivery image not found");
		}
		try {
			return Files.readAllBytes(target);
		} catch (IOException e) {
			throw new ResourceNotFoundException("Unable to read proof of delivery image");
		}
	}

	private Path resolveSafeLocalPath(String storageKey) {
		if (storageKey == null || storageKey.isBlank()
				|| storageKey.contains("..")
				|| storageKey.startsWith("/")
				|| storageKey.startsWith("\\")) {
			throw new BadRequestException("Invalid storage key");
		}
		Path resolved = localRootDir.resolve(storageKey).normalize();
		if (!resolved.startsWith(localRootDir)) {
			throw new BadRequestException("Storage path traversal blocked");
		}
		return resolved;
	}

	record DetectedImageFormat(String mimeType, String extension) {
	}

	public static DetectedImageFormat detectImageMagicBytes(byte[] bytes) {
		if (bytes == null || bytes.length < 12) {
			throw new BadRequestException(
					"Invalid image content. Only authentic JPEG, PNG, and WebP photographs are allowed.");
		}
		// 1. JPEG: FF D8 FF
		if ((bytes[0] & 0xFF) == 0xFF
				&& (bytes[1] & 0xFF) == 0xD8
				&& (bytes[2] & 0xFF) == 0xFF) {
			return new DetectedImageFormat("image/jpeg", ".jpg");
		}
		// 2. PNG: 89 50 4E 47 0D 0A 1A 0A
		if ((bytes[0] & 0xFF) == 0x89
				&& bytes[1] == 0x50
				&& bytes[2] == 0x4E
				&& bytes[3] == 0x47
				&& bytes[4] == 0x0D
				&& bytes[5] == 0x0A
				&& bytes[6] == 0x1A
				&& bytes[7] == 0x0A) {
			return new DetectedImageFormat("image/png", ".png");
		}
		// 3. WebP: "RIFF" .... "WEBP"
		if (bytes[0] == 'R' && bytes[1] == 'I' && bytes[2] == 'F' && bytes[3] == 'F'
				&& bytes[8] == 'W' && bytes[9] == 'E' && bytes[10] == 'B' && bytes[11] == 'P') {
			return new DetectedImageFormat("image/webp", ".webp");
		}
		throw new BadRequestException(
				"Unsupported or forged file content. Only authentic JPEG, PNG, and WebP photographs are allowed.");
	}

	private static String sha256Hex(byte[] bytes) {
		try {
			MessageDigest md = MessageDigest.getInstance("SHA-256");
			return HexFormat.of().formatHex(md.digest(bytes));
		} catch (Exception e) {
			throw new IllegalStateException("SHA-256 unavailable", e);
		}
	}
}
