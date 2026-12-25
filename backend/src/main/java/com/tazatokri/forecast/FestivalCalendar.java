package com.tazatokri.forecast;

import java.io.IOException;
import java.io.InputStream;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;

import org.springframework.stereotype.Component;

import tools.jackson.databind.ObjectMapper;

/**
 * Phase 11.2: fasting days and festivals, and the vegetables people usually buy for them. The dates come from a
 * Pune calendar and are kept in {@code festivals/festivals.json}; a new year must be added there every December.
 */
@Component
public class FestivalCalendar {

	/** {@code kind} joins days that sell alike, so one fasting day can teach about the next one. */
	public record Festival(String key, String kind, LocalDate from, LocalDate to, Map<String, String> name) {

		/** People buy the day before and on the day itself. */
		public boolean buysOn(LocalDate day) {
			return !day.isBefore(from.minusDays(1)) && !day.isAfter(to);
		}
	}

	private record File(String source, Map<String, List<String>> vegetables, List<Festival> days) {}

	private final File file;

	public FestivalCalendar(ObjectMapper json) {
		try (InputStream in = FestivalCalendar.class.getResourceAsStream("/festivals/festivals.json")) {
			file = json.readValue(in, File.class);
		} catch (IOException e) {
			throw new IllegalStateException("festivals.json could not be read", e);
		}
	}

	public List<Festival> all() {
		return file.days();
	}

	/** Festivals whose buying days touch this stretch of days, both ends included. */
	public List<Festival> between(LocalDate from, LocalDate to) {
		return file.days().stream()
				.filter(f -> !f.from().minusDays(1).isAfter(to) && !f.to().isBefore(from))
				.sorted(Comparator.comparing(Festival::from)).toList();
	}

	public LocalDate lastDay() {
		return file.days().stream().map(Festival::to).max(Comparator.naturalOrder()).orElseThrow();
	}

	public boolean usuallyBought(String kind, String nameEn) {
		return file.vegetables().getOrDefault(kind, List.of()).contains(plain(nameEn));
	}

	List<String> vegetables(String kind) {
		return file.vegetables().getOrDefault(kind, List.of());
	}

	/** "Potato (Batata)" and "Fresh Coriander" become "potato" and "coriander". */
	static String plain(String nameEn) {
		if (nameEn == null) return "";
		String s = nameEn.toLowerCase(Locale.ROOT);
		int bracket = s.indexOf('(');
		if (bracket > 0) s = s.substring(0, bracket);
		s = s.trim();
		return s.startsWith("fresh ") ? s.substring(6) : s;
	}
}
