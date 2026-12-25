package com.tazatokri.catalog;

import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * The words people use for vegetables: English, Marathi, Hindi, and both languages in English letters.
 * Used to read shopping lists and spoken bills. Rules only, no AI.
 *
 * Every line below is one vegetable. A vegetable in the catalog belongs to a line when one of its own names is
 * on it, so renaming "Brinjal (Vangi)" to "Brinjal" changes nothing here.
 */
public final class VegetableWords {

	/** Below this, a word is not close enough to suggest. */
	private static final double SUGGEST_FROM = 0.6;
	private static final double SURE_FROM = 0.8;
	private static final double CLEAR_LEAD = 0.12;

	private static final String[][] WORDS = {
			{ "onion", "onions", "kanda", "pyaz", "pyaaz", "कांदा", "कांदे", "प्याज" },
			{ "potato", "potatoes", "batata", "aloo", "alu", "aaloo", "बटाटा", "बटाटे", "आलू" },
			{ "tomato", "tomatoes", "tamatar", "tamata", "टोमॅटो", "टमाटर" },
			{ "coriander", "fresh coriander", "coriander leaves", "kothimbir", "kothmir", "dhania", "dhaniya", "hara dhaniya",
					"कोथिंबीर", "हरा धनिया", "धनिया" },
			{ "green chilli", "green chili", "chilli", "chili", "mirchi", "mirch", "hari mirch", "hirvi mirchi", "हिरवी मिरची",
					"मिरची", "हरी मिर्च", "मिर्ची" },
			{ "ginger", "ale", "aale", "adrak", "adarak", "आले", "आलं", "अदरक" },
			{ "garlic", "lasun", "lasoon", "lehsun", "lahsun", "लसूण", "लहसुन" },
			{ "lemon", "lime", "limbu", "nimbu", "लिंबू", "नींबू" },
			{ "spinach", "palak", "पालक" },
			{ "fenugreek", "fenugreek leaves", "methi", "मेथी" },
			{ "mint", "mint leaves", "pudina", "पुदिना", "पुदीना" },
			{ "curry leaves", "kadipatta", "kadi patta", "kadhipatta", "karipatta", "kari patta", "कढीपत्ता", "कड़ी पत्ता",
					"करी पत्ता" },
			{ "spring onion", "spring onions", "kanda pat", "kandyachi pat", "paticha kanda", "hara pyaz", "पातीचा कांदा",
					"कांदा पात", "कांद्याची पात", "हरा प्याज" },
			{ "amaranth", "math", "chaulai", "lal math", "माठ", "लाल माठ", "चौलाई" },
			{ "dill leaves", "dill", "shepu", "suva", "soya saag", "शेपू", "सोया साग" },
			{ "carrot", "carrots", "gajar", "गाजर" },
			{ "beetroot", "beet", "beet root", "chukandar", "बीट", "चुकंदर" },
			{ "radish", "mula", "mooli", "muli", "मुळा", "मूली" },
			{ "sweet potato", "ratala", "ratale", "shakarkand", "रताळे", "रताळी", "शकरकंद" },
			{ "yam", "elephant foot yam", "suran", "jimikand", "सुरण", "जिमीकंद" },
			{ "cucumber", "kakdi", "kheera", "khira", "काकडी", "खीरा" },
			{ "bottle gourd", "dudhi", "dudhi bhopla", "lauki", "ghiya", "दुधी भोपळा", "दुधी", "लौकी" },
			{ "bitter gourd", "karle", "karela", "karli", "कारले", "कारली", "करेला" },
			{ "ridge gourd", "dodka", "dodke", "turai", "tori", "दोडका", "दोडके", "तोरई", "तुरई" },
			{ "pumpkin", "bhopla", "lal bhopla", "kaddu", "भोपळा", "लाल भोपळा", "कद्दू" },
			{ "capsicum", "green capsicum", "bell pepper", "dhobli mirchi", "dhobali mirchi", "simla mirch", "shimla mirch",
					"shimla mirchi", "simla mirchi", "ढोबळी मिरची", "सिमला मिरची", "शिमला मिरची", "शिमला मिर्च" },
			{ "cabbage", "kobi", "patta gobi", "patta gobhi", "band gobi", "कोबी", "पत्ता गोभी", "पत्ता कोबी" },
			{ "cauliflower", "flower", "phool gobi", "phul gobi", "phool gobhi", "phulkobi", "fulkobi", "gobi", "gobhi", "फ्लॉवर",
					"फुलकोबी", "फूल गोभी", "फूलगोभी", "गोभी" },
			{ "brinjal", "eggplant", "aubergine", "vangi", "vange", "wangi", "baingan", "baigan", "वांगी", "वांगे", "बैंगन" },
			{ "okra", "lady finger", "ladies finger", "ladyfinger", "bhendi", "bhindi", "भेंडी", "भिंडी" },
			{ "green peas", "peas", "matar", "mutter", "vatana", "watana", "हिरवे मटार", "मटार", "हिरवे वाटाणे", "वाटाणा", "मटर",
					"हरी मटर" },
			{ "french beans", "beans", "farasbi", "farsabi", "फरसबी", "फ्रेंच बीन्स" },
			{ "cluster beans", "gavar", "gawar", "guar", "gawar phali", "गवार", "ग्वार फली", "ग्वार" },
			{ "drumstick", "drumsticks", "shevga", "shevgyachya shenga", "sahjan", "moringa", "शेवगा", "शेवगा शेंग",
					"शेवग्याच्या शेंगा", "सहजन" },
			{ "raw banana", "kaccha kela", "kacchi keli", "कच्ची केळी", "कच्चा केला" },
			{ "sweet corn", "corn", "maka", "makka", "bhutta", "स्वीट कॉर्न", "मका", "मका कणीस", "भुट्टा" },
			{ "ivy gourd", "tondli", "tindora", "kundru", "तोंडली", "कुंदरू" },
			{ "pointed gourd", "parval", "parwal", "परवल" },
			{ "snake gourd", "padwal", "padval", "chichinda", "पडवळ", "चिचिंडा" },
			{ "sponge gourd", "ghosale", "ghosali", "gilki", "nenua", "घोसाळे", "घोसाळी", "गिलकी" },
			{ "round gourd", "dhemse", "tinda", "ढेमसे", "टिंडा" },
			{ "ash gourd", "kohala", "kohla", "petha", "कोहळा", "पेठा" },
			{ "spiny gourd", "kartoli", "kantola", "kakoda", "kakrol", "करटोली", "कर्टुले", "ककोड़ा", "कंटोला" },
			{ "long beans", "cowpea", "cowpea beans", "chavli", "chavali", "chawli", "lobia", "barbati", "चवळीच्या शेंगा", "चवळी",
					"चवळी शेंग", "लोबिया फली", "लोबिया", "बरबटी" },
			{ "flat beans", "ghevda", "wal", "val papdi", "papdi", "sem", "sem phali", "घेवडा", "वाल पापडी", "पापडी", "सेम फली",
					"सेम" },
			{ "double beans", "double bee", "डबल बी", "डबल बीन्स" },
			{ "colocasia leaves", "aluchi pane", "alu vadi pane", "arbi ke patte", "अळूची पाने", "अळू", "अरबी के पत्ते" },
			{ "colocasia root", "taro", "arvi", "arbi", "alkudi", "अळकुडी", "अरवी", "अरबी" },
			{ "kohlrabi", "navalkol", "knol khol", "ganth gobi", "नवलकोल", "गांठ गोभी" },
			{ "turnip", "shalgam", "salgam", "shaljam", "सलगम", "शलगम", "शलजम" },
			{ "broccoli", "brokoli", "ब्रोकोली", "ब्रोकली" },
			{ "button mushroom", "mushroom", "mushrooms", "khumbi", "alambi", "बटण मशरूम", "मशरूम", "अळंबी", "बटन मशरूम" },
			{ "red cabbage", "purple cabbage", "lal kobi", "लाल कोबी", "लाल पत्ता गोभी" },
			{ "lettuce", "salad leaves", "salad patta", "लेट्यूस", "सलाद पत्ता" },
			{ "baby corn", "babycorn", "बेबी कॉर्न" },
			{ "zucchini", "zukini", "झुकिनी", "ज़ुकिनी" },
			{ "red capsicum", "red bell pepper", "lal shimla mirch", "लाल ढोबळी मिरची", "लाल शिमला मिर्च" },
			{ "yellow capsicum", "yellow bell pepper", "pili shimla mirch", "पिवळी ढोबळी मिरची", "पीली शिमला मिर्च" },
			{ "raw mango", "kairi", "kaccha aam", "कैरी", "कच्चा आम" },
			{ "raw papaya", "kacchi papai", "kaccha papita", "कच्ची पपई", "कच्चा पपीता" },
			{ "raw jackfruit", "jackfruit", "phanas", "fanas", "kathal", "कच्चा फणस", "फणस", "कच्चा कटहल", "कटहल" },
			{ "amla", "avla", "awla", "gooseberry", "आवळा", "आवळे", "आंवला" },
			{ "sorrel leaves", "sorrel", "chuka", "चुका", "चूका" },
			{ "gongura", "ambadi", "अंबाडी", "गोंगुरा" },
			{ "mustard leaves", "sarson", "sarson ka saag", "मोहरीची पाने", "सरसों का साग", "सरसों" },
			{ "bathua", "chakvat", "चाकवत", "बथुआ" },
			{ "purslane", "ghol", "kulfa", "घोळ", "कुलफा" },
			{ "green garlic", "lasnachi pat", "hara lehsun", "लसणाची पात", "ओला लसूण", "हरा लहसुन" },
			{ "fresh turmeric", "turmeric", "oli halad", "kacchi haldi", "ओली हळद", "हळद", "कच्ची हल्दी" },
			{ "green chickpeas", "harbhara", "ola harbhara", "hara chana", "ओला हरभरा", "हरभरा", "हरा चना" },
			{ "pigeon pea pods", "turichya shenga", "tur shenga", "arhar phali", "तुरीच्या शेंगा", "अरहर फली" },
			{ "groundnut pods", "groundnut", "peanuts", "bhuimug", "bhuimug shenga", "mungfali", "भुईमुगाच्या शेंगा",
					"ओल्या शेंगा", "भुईमूग", "मूंगफली", "कच्ची मूंगफली" },
			{ "coconut", "naral", "nariyal", "नारळ", "नारियल" },
			{ "banana flower", "kelphul", "kele ka phool", "केळफूल", "केले का फूल" },
			{ "bajji chilli", "bhajji mirchi", "bhavnagri mirchi", "भजीची मिरची", "भावनगरी मिर्च" },
			{ "cherry tomato", "cherry tomatoes", "चेरी टोमॅटो", "चेरी टमाटर" },
	};

	private static final Map<String, Integer> LINE_OF = new HashMap<>();
	private static final int LONGEST_NAME = 4;

	static {
		for (int i = 0; i < WORDS.length; i++) {
			for (String word : WORDS[i]) LINE_OF.putIfAbsent(clean(word), i);
		}
	}

	private VegetableWords() {
	}

	/** One vegetable that sounds like what was written. The score is 1 for the same sound. */
	public record Guess(Vegetable vegetable, double score) {
	}

	/** What the shop calls it, or an everyday word for it. Null when nothing fits for certain. */
	public static Vegetable find(String written, List<Vegetable> catalog) {
		String text = clean(written);
		if (text.isEmpty()) return null;
		for (Vegetable v : catalog) {
			if (ownNames(v).contains(text)) return v;
		}
		Integer line = lineIn(text);
		if (line == null) return null;
		return catalog.stream().filter(v -> lines(v).contains(line)).findFirst().orElse(null);
	}

	/** True when we know the word, also when the shop does not sell that vegetable. */
	public static boolean known(String written) {
		return lineIn(clean(written)) != null;
	}

	/** The nearest vegetables for a word we could not read, best first: "alo" gives Potato. */
	public static List<Guess> closest(String written, List<Vegetable> catalog, int max) {
		String text = clean(written).replaceAll("\\d+", " ").trim();
		if (text.length() < 3) return List.of();
		Set<String> parts = new LinkedHashSet<>();
		parts.add(sound(text));
		for (String word : text.split("\\s+")) {
			if (word.length() >= 4) parts.add(sound(word));
		}
		List<Guess> guesses = new ArrayList<>();
		for (Vegetable v : catalog) {
			Set<String> names = new LinkedHashSet<>(ownNames(v));
			for (int line : lines(v)) names.addAll(List.of(WORDS[line]));
			double best = 0;
			for (String name : names) {
				String target = sound(clean(name));
				if (target.length() < 2) continue;
				for (String part : parts) best = Math.max(best, likeness(part, target));
			}
			if (best >= SUGGEST_FROM) guesses.add(new Guess(v, best));
		}
		guesses.sort(Comparator.comparingDouble(Guess::score).reversed());
		return guesses.size() > max ? List.copyOf(guesses.subList(0, max)) : guesses;
	}

	/** The first guess, when it is close and nothing else comes near it. */
	public static Vegetable clearWinner(List<Guess> guesses) {
		if (guesses.isEmpty() || guesses.get(0).score() < SURE_FROM) return null;
		if (guesses.size() > 1 && guesses.get(0).score() - guesses.get(1).score() < CLEAR_LEAD) return null;
		return guesses.get(0).vegetable();
	}

	/** The longest known name inside the text, by whole words: "hara pyaz" is not "pyaz". */
	private static Integer lineIn(String text) {
		String[] words = text.split(" ");
		for (int length = Math.min(LONGEST_NAME, words.length); length > 0; length--) {
			for (int from = 0; from + length <= words.length; from++) {
				String part = String.join(" ", List.of(words).subList(from, from + length));
				Integer line = LINE_OF.get(part);
				if (line == null && part.endsWith("s")) line = LINE_OF.get(part.substring(0, part.length() - 1));
				if (line != null) return line;
			}
		}
		return null;
	}

	private static Set<Integer> lines(Vegetable v) {
		Set<Integer> found = new LinkedHashSet<>();
		for (String name : ownNames(v)) {
			Integer line = LINE_OF.get(name);
			if (line != null) found.add(line);
		}
		// "Capsicum (Green)" and "Brinjal (Vangi)" are both on one line only; keep the one of the main name.
		return found.size() > 1 ? Set.of(found.iterator().next()) : found;
	}

	private static Set<String> ownNames(Vegetable v) {
		Set<String> names = new LinkedHashSet<>();
		String en = v.getNameEn() == null ? "" : v.getNameEn();
		int bracket = en.indexOf('(');
		if (bracket > 0) names.add(clean(en.substring(0, bracket)));
		names.add(clean(en));
		names.add(clean(v.getNameMr()));
		names.add(clean(v.getNameHi()));
		if (bracket > 0) names.add(clean(en.substring(bracket)));
		names.remove("");
		return names;
	}

	static String clean(String s) {
		if (s == null) return "";
		return Normalizer.normalize(s, Normalizer.Form.NFC).toLowerCase(Locale.ROOT).replaceAll("[^\\p{L}\\p{M}\\p{N}]+", " ").trim();
	}

	/** Spellings that sound alike become the same: baingan and bengan, aloo and alo, लसुण and लसूण. */
	static String sound(String cleaned) {
		return cleaned.replace(" ", "")
				.replace("ee", "i").replace("oo", "u").replace("ou", "u").replace("ai", "e").replace("ei", "e")
				.replace("ph", "f").replace("ch", "\u0001").replace("w", "v").replace("z", "j").replace("q", "k")
				.replace("c", "k").replace("\u0001", "c").replace("h", "").replace("y", "i").replace("o", "u")
				.replace("ी", "ि").replace("ू", "ु").replace("ई", "इ").replace("ऊ", "उ").replace("ॅ", "े").replace("ॉ", "ो")
				.replace("ँ", "ं").replace("़", "").replace("ण", "न").replace("ळ", "ल").replace("श", "स").replace("ष", "स")
				.replaceAll("(.)\\1+", "$1");
	}

	private static double likeness(String a, String b) {
		int shorter = Math.min(a.length(), b.length());
		int longer = Math.max(a.length(), b.length());
		if (longer == 0) return 0;
		double score = 1 - (double) distance(a, b) / longer;
		// "methikade" starts with "methi": worth asking about, never sure.
		if (shorter >= 4 && longer > shorter && (a.startsWith(b) || b.startsWith(a))) score = Math.max(score, 0.7);
		return score;
	}

	private static int distance(String a, String b) {
		int[] row = new int[b.length() + 1];
		for (int j = 0; j <= b.length(); j++) row[j] = j;
		for (int i = 1; i <= a.length(); i++) {
			int corner = row[0];
			row[0] = i;
			for (int j = 1; j <= b.length(); j++) {
				int next = Math.min(Math.min(row[j], row[j - 1]) + 1, corner + (a.charAt(i - 1) == b.charAt(j - 1) ? 0 : 1));
				corner = row[j];
				row[j] = next;
			}
		}
		return row[b.length()];
	}
}
