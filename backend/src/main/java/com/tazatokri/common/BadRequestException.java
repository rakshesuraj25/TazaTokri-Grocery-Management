package com.tazatokri.common;

public class BadRequestException extends RuntimeException {

	/** Optional: lets the app show its own translated text instead of the English message. */
	private final String code;

	public BadRequestException(String message) {
		this(message, null);
	}

	public BadRequestException(String message, String code) {
		super(message);
		this.code = code;
	}

	public String getCode() {
		return code;
	}
}
