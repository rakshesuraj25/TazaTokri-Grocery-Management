package com.tazatokri.ai;

import com.tazatokri.common.BadRequestException;

/** An AI model could not answer. The reason goes to the app as a code, so it can explain in the user's language. */
public class AiModelException extends BadRequestException {

	public enum Reason {
		/** Overloaded, or too many requests this minute. Works again soon. */
		BUSY("The assistant is busy. Please try again in a minute."),
		/** Google's free limit for the day is used up. It starts again at midnight Pacific time, about 1 pm in India. */
		DAILY_LIMIT("Google's free limit for today is used up. It starts again around 1 pm."),
		TOO_SLOW("The assistant took too long to answer. Please ask again, or ask a shorter question."),
		FAILED("The assistant could not answer. Please try again.");

		private final String message;

		Reason(String message) {
			this.message = message;
		}
	}

	private final Reason reason;

	public AiModelException(Reason reason) {
		super(reason.message, "ASSISTANT_" + reason.name());
		this.reason = reason;
	}

	public Reason getReason() {
		return reason;
	}
}
