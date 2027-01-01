package com.tazatokri.push;

import java.util.Map;

import com.tazatokri.order.OrderStatus;

/** The words of each alert, in the language chosen on that phone. */
final class PushText {

	private PushText() {}

	private static String pick(String language, String en, String mr, String hi) {
		return switch (language) {
			case "mr" -> mr;
			case "hi" -> hi;
			default -> en;
		};
	}

	static String newOrderTitle(String lang, Long orderId) {
		return pick(lang, "New order #", "नवीन ऑर्डर #", "नया ऑर्डर #") + orderId;
	}

	static String newOrderBody(String lang, int items, String total, boolean cash) {
		return pick(lang, items + (items == 1 ? " item" : " items"), items + (items == 1 ? " वस्तू" : " वस्तू"),
				items + (items == 1 ? " चीज़" : " चीज़ें")) + " · ₹" + total + " · "
				+ (cash ? pick(lang, "cash on delivery", "डिलिव्हरीवर रोख", "डिलीवरी पर कैश")
						: pick(lang, "paid online", "ऑनलाइन पैसे दिले", "ऑनलाइन पैसे दिए"));
	}

	static String refundTitle(String lang, Long orderId) {
		return pick(lang, "Problem reported, order #", "तक्रार आली, ऑर्डर #", "शिकायत आई, ऑर्डर #") + orderId;
	}

	static String refundBody(String lang, String amount) {
		return pick(lang, "Items worth ₹" + amount + ". Look at the photo and decide.",
				"₹" + amount + " च्या वस्तू. फोटो पाहून निर्णय घ्या.", "₹" + amount + " की चीज़ें। फ़ोटो देखकर फ़ैसला करें।");
	}

	static String riderTitle(String lang, Long orderId, boolean given) {
		return given
				? pick(lang, "New delivery, order #", "नवीन डिलिव्हरी, ऑर्डर #", "नई डिलीवरी, ऑर्डर #") + orderId
				: pick(lang, "Order #" + orderId + " is no longer yours", "ऑर्डर #" + orderId + " आता तुमच्याकडे नाही",
						"ऑर्डर #" + orderId + " अब आपके पास नहीं है");
	}

	static String riderBody(String lang, boolean given) {
		return given
				? pick(lang, "Open the app for the address.", "पत्ता पाहण्यासाठी ॲप उघडा.", "पता देखने के लिए ऐप खोलें।")
				: pick(lang, "You do not have to deliver it.", "ही डिलिव्हरी तुम्हाला करायची नाही.",
						"यह डिलीवरी आपको नहीं करनी है।");
	}

	static String codeTitle(String lang) {
		return pick(lang, "Somebody needs a code", "कोणाला तरी कोड हवा आहे", "किसी को कोड चाहिए");
	}

	static String codeBody(String lang, boolean newNumber) {
		return newNumber
				? pick(lang, "New phone number. Open Customer help, make the code and send it.",
						"नवीन फोन नंबर. ‘ग्राहक मदत’ उघडा, कोड बनवा आणि पाठवा.",
						"नया फ़ोन नंबर। ‘ग्राहक मदद’ खोलें, कोड बनाएँ और भेजें।")
				: pick(lang, "Forgot the password. Open Customer help, make the code and send it.",
						"पासवर्ड विसरला. ‘ग्राहक मदत’ उघडा, कोड बनवा आणि पाठवा.",
						"पासवर्ड भूल गए। ‘ग्राहक मदद’ खोलें, कोड बनाएँ और भेजें।");
	}

	static String orderTitle(String lang, Long orderId) {
		return pick(lang, "Order #", "ऑर्डर #", "ऑर्डर #") + orderId;
	}

	private static final Map<OrderStatus, String[]> CUSTOMER = Map.of(
			OrderStatus.CONFIRMED, new String[] { "The shop accepted your order.", "दुकानाने तुमची ऑर्डर घेतली आहे.",
					"दुकान ने आपका ऑर्डर ले लिया है।" },
			OrderStatus.PACKED, new String[] { "Your order is packed.", "तुमची ऑर्डर पॅक झाली आहे.",
					"आपका ऑर्डर पैक हो गया है।" },
			OrderStatus.OUT_FOR_DELIVERY, new String[] { "Your order is on the way. Tap here for your delivery code.",
					"तुमची ऑर्डर निघाली आहे. डिलिव्हरी कोडसाठी इथे टॅप करा.",
					"आपका ऑर्डर निकल चुका है। डिलीवरी कोड के लिए यहाँ टैप करें।" },
			OrderStatus.DELIVERED, new String[] { "Delivered. Something wrong? Tell us within 24 hours.",
					"ऑर्डर पोहोचली. काही अडचण असेल तर 24 तासांत कळवा.",
					"ऑर्डर पहुँच गया। कोई दिक्कत हो तो 24 घंटे में बताएँ।" },
			OrderStatus.CANCELLED, new String[] { "Your order was cancelled.", "तुमची ऑर्डर रद्द झाली आहे.",
					"आपका ऑर्डर रद्द हो गया है।" });

	/** Null when the customer needs no alert for this step. */
	static String customerBody(String lang, OrderStatus status) {
		String[] words = CUSTOMER.get(status);
		return words == null ? null : pick(lang, words[0], words[1], words[2]);
	}

	static String test(String lang) {
		return pick(lang, "Alerts work on this phone.", "या फोनवर सूचना चालू आहेत.", "इस फ़ोन पर सूचनाएँ चालू हैं।");
	}
}
