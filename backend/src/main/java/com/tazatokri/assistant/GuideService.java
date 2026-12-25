package com.tazatokri.assistant;

import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import com.tazatokri.user.Role;

import tools.jackson.databind.ObjectMapper;

/**
 * Finds the parts of the shop guide that answer a question (RAG: retrieval-augmented generation). The assistant
 * then answers from those parts only. Two searches are combined: by meaning (Gemini embeddings, so a question in
 * Marathi finds an English part) and by words (our own code, which also works alone when Google does not answer).
 * The guide is small, so its vectors stay in memory and no special database is needed.
 */
@Service
public class GuideService {

	private static final Logger log = LoggerFactory.getLogger(GuideService.class);
	static final int TOP = 4;
	/** After Google failed, search by words alone for this long before asking for the guide's vectors again. */
	private static final long RETRY_MS = 5 * 60_000;
	private static final Pattern WORD = Pattern.compile("[\\p{L}\\p{M}\\p{N}]+");
	private static final Set<String> COMMON = Set.of("the", "and", "for", "how", "what", "when", "can", "you", "does",
			"with", "from", "this", "that", "are", "was", "should", "where", "which", "who", "why", "have", "has", "get",
			"कसे", "कसा", "कशी", "काय", "आहे", "आहेत", "करायचे", "करायचा", "करायची", "करू", "कुठे", "मला", "तर", "आणि",
			"कैसे", "क्या", "है", "हैं", "करें", "करना", "करूँ", "कहाँ", "मुझे", "तो", "और", "का", "की", "के", "को", "में", "से");

	/** One part of the guide. {@code words} are other ways people say it; {@code buttons} are the exact names on screen. */
	public record Section(String id, boolean owner, Map<String, String> title, String text, String words,
			List<Map<String, String>> buttons) {}

	/** What the AI gets for one part it may answer from. */
	public record Hit(String id, Map<String, String> title, String text, List<Map<String, String>> buttons) {}

	public record Result(List<Hit> sections) {}

	private record Guide(List<Section> sections) {}

	private final AssistantModel model;
	private final List<Section> sections;
	private final List<Map<String, Integer>> wordWeights = new ArrayList<>();
	private volatile List<float[]> vectors;
	private volatile long failedAt;

	public GuideService(AssistantModel model, ObjectMapper json) {
		this.model = model;
		try (InputStream in = GuideService.class.getResourceAsStream("/guide/shop-guide.json")) {
			this.sections = json.readValue(in, Guide.class).sections();
		} catch (IOException e) {
			throw new IllegalStateException("The shop guide could not be read", e);
		}
		for (Section s : sections) {
			Map<String, Integer> w = new HashMap<>();
			s.title().values().forEach(t -> add(w, t, 3));
			add(w, s.words(), 3);
			add(w, s.text(), 1);
			s.buttons().forEach(b -> b.values().forEach(t -> add(w, t, 1)));
			wordWeights.add(w);
		}
	}

	public List<Section> sections() {
		return sections;
	}

	/** Up to four parts, best first. Parts about owner-only screens are found for the owner only. */
	public Result search(String question, Role role) {
		String q = question == null ? "" : question.trim();
		if (q.isEmpty()) return new Result(List.of());
		double[] byWords = wordScores(q);
		double[] byMeaning = meaningScores(q);
		double[] score = new double[sections.size()];
		addRanks(score, byWords);
		if (byMeaning != null) addRanks(score, byMeaning);
		List<Integer> order = new ArrayList<>();
		for (int i = 0; i < score.length; i++) {
			if (score[i] > 0 && (role == Role.OWNER || !sections.get(i).owner())) order.add(i);
		}
		order.sort(Comparator.comparingDouble((Integer i) -> score[i]).reversed());
		return new Result(order.stream().limit(TOP).map(sections::get)
				.map(s -> new Hit(s.id(), s.title(), s.text(), s.buttons())).toList());
	}

	/** Adds 1/(10+place) for each part, so the two searches count equally whatever their own scales are. */
	private static void addRanks(double[] total, double[] scores) {
		Integer[] order = new Integer[scores.length];
		for (int i = 0; i < order.length; i++) order[i] = i;
		Arrays.sort(order, Comparator.comparingDouble((Integer i) -> scores[i]).reversed());
		for (int place = 0; place < order.length; place++) {
			if (scores[order[place]] > 0) total[order[place]] += 1.0 / (10 + place);
		}
	}

	private double[] wordScores(String question) {
		double[] out = new double[sections.size()];
		for (String w : new LinkedHashSet<>(words(question))) {
			int[] hit = new int[sections.size()];
			int found = 0;
			for (int i = 0; i < hit.length; i++) {
				for (Map.Entry<String, Integer> e : wordWeights.get(i).entrySet()) {
					if (e.getValue() > hit[i] && same(w, e.getKey())) hit[i] = e.getValue();
				}
				if (hit[i] > 0) found++;
			}
			// A word that is in few parts says more than one that is in many.
			for (int i = 0; i < hit.length && found > 0; i++) out[i] += hit[i] * Math.log(1 + (double) hit.length / found);
		}
		return out;
	}

	/** The same word, or one with another ending: "refunds"/"refund", "बिलाचे"/"बिल". */
	private static boolean same(String a, String b) {
		if (a.equals(b)) return true;
		String shorter = a.length() < b.length() ? a : b;
		String longer = a.length() < b.length() ? b : a;
		return shorter.length() >= 3 && longer.length() - shorter.length() <= 4 && longer.startsWith(shorter);
	}

	private static List<String> words(String text) {
		List<String> out = new ArrayList<>();
		Matcher m = WORD.matcher(text.toLowerCase(Locale.ROOT));
		while (m.find()) if (m.group().length() >= 2 && !COMMON.contains(m.group())) out.add(m.group());
		return out;
	}

	private static void add(Map<String, Integer> weights, String text, int weight) {
		for (String w : words(text)) weights.merge(w, weight, Math::max);
	}

	/** Null when the meaning search cannot be used now. */
	private double[] meaningScores(String question) {
		if (!model.isConfigured() || System.currentTimeMillis() - failedAt < RETRY_MS) return null;
		try {
			List<float[]> guide = vectors;
			if (guide == null) {
				guide = model.embed(sections.stream().map(s -> "title: " + s.title().get("en") + " | text: " + s.text()
						+ " " + s.words()).toList());
				if (guide.size() != sections.size()) throw new IllegalStateException("wrong number of vectors");
				vectors = guide;
			}
			float[] q = model.embed(List.of("task: question answering | query: " + question)).getFirst();
			double[] out = new double[guide.size()];
			for (int i = 0; i < out.length; i++) out[i] = cosine(q, guide.get(i));
			return out;
		} catch (RuntimeException e) {
			failedAt = System.currentTimeMillis();
			log.warn("Guide search by meaning is off for now: {}", e.getMessage());
			return null;
		}
	}

	static double cosine(float[] a, float[] b) {
		double dot = 0;
		double aa = 0;
		double bb = 0;
		for (int i = 0; i < Math.min(a.length, b.length); i++) {
			dot += a[i] * b[i];
			aa += a[i] * a[i];
			bb += b[i] * b[i];
		}
		return aa == 0 || bb == 0 ? 0 : dot / Math.sqrt(aa * bb);
	}
}
