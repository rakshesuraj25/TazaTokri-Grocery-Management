package com.tazatokri.assistant;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import com.tazatokri.ai.AiModelException;
import com.tazatokri.common.BadRequestException;
import com.tazatokri.report.MissedSalesService;
import com.tazatokri.report.ReportService;
import com.tazatokri.report.VegetableProfit;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * Phase 5.9: a short monthly note, written by the AI from the month's own reports (sales, profit, wastage,
 * missed sales, days switched off), on which vegetables need attention and the likely reason. Written
 * automatically on the 1st for the month before, in all three languages; the owner can ask for it again.
 */
@Service
public class ProductHealthService {

	private static final Logger log = LoggerFactory.getLogger(ProductHealthService.class);
	public static final Set<String> LANGS = Set.of("en", "mr", "hi");

	public record Note(String month, String lang, String body, LocalDateTime createdAt, boolean enabled) {}

	private final ProductHealthNoteRepository notes;
	private final AssistantService assistant;
	private final AssistantModel model;
	private final MissedSalesService missedSales;
	private final ReportService reports;
	private final ObjectMapper json;
	private final Clock clock;

	public ProductHealthService(ProductHealthNoteRepository notes, AssistantService assistant, AssistantModel model,
			MissedSalesService missedSales, ReportService reports, ObjectMapper json, Clock clock) {
		this.notes = notes;
		this.assistant = assistant;
		this.model = model;
		this.missedSales = missedSales;
		this.reports = reports;
		this.json = json;
		this.clock = clock;
	}

	static String checkMonth(String month, YearMonth thisMonth) {
		try {
			YearMonth m = YearMonth.parse(month);
			if (m.isAfter(thisMonth)) throw new BadRequestException("That month has not started yet.");
			return m.toString();
		} catch (BadRequestException e) {
			throw e;
		} catch (RuntimeException e) {
			throw new BadRequestException("Month must look like 2026-12.");
		}
	}

	static String checkLang(String lang) {
		return lang != null && LANGS.contains(lang) ? lang : "en";
	}

	/** The saved note, or an empty one when none was written yet. Never calls the AI. */
	public Note get(String month, String lang) {
		String m = checkMonth(month, YearMonth.now(clock));
		String l = checkLang(lang);
		return notes.findByMonthAndLang(m, l)
				.map(n -> new Note(m, l, n.getBody(), n.getCreatedAt(), assistant.isEnabled()))
				.orElse(new Note(m, l, null, null, assistant.isEnabled()));
	}

	/** Writes (or rewrites) the note with the AI and saves it. */
	public Note write(String month, String lang) {
		if (!assistant.isEnabled()) throw new BadRequestException("The assistant is switched off.");
		String m = checkMonth(month, YearMonth.now(clock));
		String l = checkLang(lang);
		String data = json.writeValueAsString(facts(m));
		Map<String, Object> request = Map.of(
				"systemInstruction", Map.of("parts", List.of(Map.of("text", prompt(l)))),
				"contents", List.of(Map.of("role", "user", "parts", List.of(Map.of("text", "Month " + m + " data:\n" + data)))),
				"generationConfig", Map.of("temperature", 0.3, "maxOutputTokens", 8192));
		String body = assistant.withBackup(name -> noteText(model.generate(name, request)));
		ProductHealthNote n = notes.findByMonthAndLang(m, l).orElseGet(ProductHealthNote::new);
		n.setMonth(m);
		n.setLang(l);
		n.setBody(body);
		n.setCreatedAt(LocalDateTime.now(clock));
		notes.save(n);
		return new Note(m, l, body, n.getCreatedAt(), true);
	}

	/** The note in the AI's reply. An empty reply counts as a failure, so the backup model may try. */
	static String noteText(JsonNode reply) {
		StringBuilder text = new StringBuilder();
		for (JsonNode part : reply.path("candidates").path(0).path("content").path("parts")) {
			if (part.hasNonNull("text") && !part.path("thought").asBoolean(false)) text.append(part.path("text").asText());
		}
		String body = text.toString().trim();
		if (body.isEmpty()) throw new AiModelException(AiModelException.Reason.FAILED);
		return body.length() > 4000 ? body.substring(0, 4000) : body;
	}

	/**
	 * On the 1st at 7:10 am, write last month's note in all three languages. Skipped when the assistant is off.
	 * Not at 7:00: the morning message runs then, and both together need too much memory.
	 */
	@Scheduled(cron = "0 10 7 1 * *", zone = "Asia/Kolkata")
	public void writeLastMonth() {
		if (!assistant.isEnabled()) return;
		String last = YearMonth.now(clock).minusMonths(1).toString();
		for (String l : List.of("en", "mr", "hi")) {
			try {
				write(last, l);
			} catch (RuntimeException e) {
				log.warn("Product health note {} {} not written: {}", last, l, e.getMessage());
			}
		}
	}

	/** Only shop numbers per vegetable; no customer data. */
	Map<String, Object> facts(String month) {
		YearMonth ym = YearMonth.parse(month);
		LocalDate from = ym.atDay(1);
		LocalDate today = LocalDate.now(clock);
		LocalDate to = ym.atEndOfMonth().isAfter(today) ? today : ym.atEndOfMonth();
		List<VegetableProfit.Line> profit = reports.intelligence(from, to).vegetableProfit();
		MissedSalesService.Report missed = missedSales.forMonth(month);
		return facts(month, from, to, profit, missed);
	}

	static Map<String, Object> facts(String month, LocalDate from, LocalDate to, List<VegetableProfit.Line> profit,
			MissedSalesService.Report missed) {
		Map<Long, Map<String, Object>> byVeg = new LinkedHashMap<>();
		for (VegetableProfit.Line p : profit) {
			Map<String, Object> m = row(byVeg, p.vegetableId(), p.nameEn(), String.valueOf(p.baseUnit()));
			m.put("qtySold", p.qtySold());
			m.put("revenue", p.revenue());
			m.put("marginPercent", p.marginPercent());
			m.put("wastageQty", p.wastageQty());
			m.put("wastagePercent", p.wastagePercent());
			m.put("netProfit", p.netProfit());
			m.put("lossMaking", p.lossMaking());
		}
		for (MissedSalesService.Line l : missed.lines()) {
			Map<String, Object> m = row(byVeg, l.vegetableId(), l.nameEn(), String.valueOf(l.baseUnit()));
			m.put("missedSales", l.missedAmount());
			m.put("daysSwitchedOff", l.unavailableDays());
			m.put("ordersAffected", l.ordersAffected());
		}
		List<Map<String, Object>> rows = new ArrayList<>(byVeg.values());
		rows.sort(Comparator.comparing((Map<String, Object> r) -> (BigDecimal) r.getOrDefault("revenue", BigDecimal.ZERO)).reversed());
		Map<String, Object> out = new LinkedHashMap<>();
		out.put("month", month);
		out.put("from", from.toString());
		out.put("to", to.toString());
		out.put("totalMissedSales", missed.totals().missedAmount());
		out.put("complaints", missed.totals().complaints());
		out.put("vegetables", rows.size() > 60 ? rows.subList(0, 60) : rows);
		return out;
	}

	private static Map<String, Object> row(Map<Long, Map<String, Object>> byVeg, Long id, String name, String unit) {
		return byVeg.computeIfAbsent(id, k -> {
			Map<String, Object> m = new LinkedHashMap<>();
			m.put("name", name);
			m.put("unit", unit);
			return m;
		});
	}

	static String prompt(String lang) {
		return "You write a monthly note for the owner of a small family vegetable shop in India. "
				+ "Write in " + AssistantService.languageName(lang) + ", plain words, no jargon. "
				+ "Use only the numbers given. Amounts are in rupees (₹); quantities are in each vegetable's unit.\n"
				+ "Format, plain text:\n"
				+ "1. One line: how the month went overall.\n"
				+ "2. 'Needs attention' with up to 8 '- ' bullets: a vegetable that sold poorly, made a loss, had high wastage "
				+ "(over about 10%), missed sales or was switched off for days. For each: what happened (with the number), "
				+ "the most likely reason from the data (for example out of stock, priced too high, spoiled before selling, "
				+ "packed short), and one practical step.\n"
				+ "3. 'Went well' with up to 3 '- ' bullets.\n"
				+ "Do not invent reasons the data cannot support; say 'reason not clear' instead. Under 250 words.";
	}
}
