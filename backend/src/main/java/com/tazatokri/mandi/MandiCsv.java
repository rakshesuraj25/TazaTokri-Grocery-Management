package com.tazatokri.mandi;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeFormatterBuilder;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Phase 5.6: reads a mandi price file saved as CSV from Agmarknet ("Price Date", "Modal Price (Rs./Quintal)")
 * or data.gov.in ("Arrival_Date", "Modal_x0020_Price"). Columns are found by name, so their order does not
 * matter. Pure: no database.
 */
public final class MandiCsv {

	public record Row(LocalDate date, String market, String commodity, String variety, BigDecimal min,
			BigDecimal max, BigDecimal modal) {}

	/** {@code skipped} lists line numbers (1 = header) that could not be read. */
	public record Result(List<Row> rows, List<Integer> skipped) {}

	public static final int MAX_ROWS = 20_000;

	private static final List<DateTimeFormatter> DATES = List.of(
			fmt("dd/MM/yyyy"), fmt("d/M/yyyy"), fmt("dd-MM-yyyy"), fmt("yyyy-MM-dd"),
			fmt("dd-MMM-yyyy"), fmt("d MMM yyyy"), fmt("dd MMM yyyy"));

	private MandiCsv() {}

	private static DateTimeFormatter fmt(String pattern) {
		return new DateTimeFormatterBuilder().parseCaseInsensitive().appendPattern(pattern).toFormatter(Locale.ENGLISH);
	}

	public static Result parse(String text) {
		List<Row> rows = new ArrayList<>();
		List<Integer> skipped = new ArrayList<>();
		if (text == null || text.isBlank()) return new Result(rows, skipped);
		String[] lines = text.replace("\r\n", "\n").replace('\r', '\n').split("\n");
		int headerAt = -1;
		int date = -1, market = -1, commodity = -1, variety = -1, min = -1, max = -1, modal = -1;
		for (int i = 0; i < lines.length && headerAt < 0; i++) {
			List<String> cells = split(lines[i]);
			for (int c = 0; c < cells.size(); c++) {
				String h = cells.get(c).toLowerCase(Locale.ROOT).replace("_x0020_", " ").replace('_', ' ');
				if (h.contains("code") || h.contains("sl no")) continue; // "Commodity Code", "Market Code"
				if (h.contains("modal")) modal = c;
				else if (h.contains("min")) min = c;
				else if (h.contains("max")) max = c;
				else if (h.contains("commodity")) commodity = c;
				else if (h.contains("variety")) variety = c;
				else if (h.contains("market")) market = c;
				else if (h.contains("date")) date = c;
			}
			if (modal >= 0 && commodity >= 0 && date >= 0 && market >= 0) headerAt = i;
			else date = market = commodity = variety = min = max = modal = -1;
		}
		if (headerAt < 0) throw new IllegalArgumentException("No header with Market, Commodity, Modal price and Date");

		for (int i = headerAt + 1; i < lines.length; i++) {
			if (lines[i].isBlank()) continue;
			if (rows.size() >= MAX_ROWS) throw new IllegalArgumentException("More than " + MAX_ROWS + " rows");
			List<String> cells = split(lines[i]);
			try {
				LocalDate d = date(cell(cells, date));
				String m = cell(cells, market);
				String com = cell(cells, commodity);
				BigDecimal mod = number(cell(cells, modal));
				if (d == null || m.isEmpty() || com.isEmpty() || mod == null || mod.signum() <= 0) {
					skipped.add(i + 1);
					continue;
				}
				rows.add(new Row(d, cut(m), cut(com), cut(cell(cells, variety)), number(cell(cells, min)),
						number(cell(cells, max)), mod));
			} catch (RuntimeException e) {
				skipped.add(i + 1);
			}
		}
		return new Result(rows, skipped);
	}

	private static String cut(String s) {
		return s.length() > 150 ? s.substring(0, 150) : s;
	}

	private static String cell(List<String> cells, int index) {
		return index >= 0 && index < cells.size() ? cells.get(index).trim() : "";
	}

	private static LocalDate date(String s) {
		if (s.isEmpty()) return null;
		for (DateTimeFormatter f : DATES) {
			try {
				return LocalDate.parse(s, f);
			} catch (DateTimeParseException ignored) {
				// try the next format
			}
		}
		return null;
	}

	private static BigDecimal number(String s) {
		String clean = s.replace(",", "").trim();
		if (clean.isEmpty() || clean.equalsIgnoreCase("NR") || clean.equals("-")) return null;
		return new BigDecimal(clean);
	}

	/** Splits one CSV line; handles "quoted, cells" and "" inside quotes. */
	static List<String> split(String line) {
		List<String> out = new ArrayList<>();
		StringBuilder cur = new StringBuilder();
		boolean quoted = false;
		for (int i = 0; i < line.length(); i++) {
			char ch = line.charAt(i);
			if (quoted) {
				if (ch == '"' && i + 1 < line.length() && line.charAt(i + 1) == '"') {
					cur.append('"');
					i++;
				} else if (ch == '"') {
					quoted = false;
				} else {
					cur.append(ch);
				}
			} else if (ch == '"') {
				quoted = true;
			} else if (ch == ',') {
				out.add(cur.toString());
				cur.setLength(0);
			} else {
				cur.append(ch);
			}
		}
		out.add(cur.toString());
		return out;
	}
}
