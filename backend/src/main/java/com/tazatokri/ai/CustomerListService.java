package com.tazatokri.ai;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.tazatokri.ai.AiAssistantService.CatalogMatch;
import com.tazatokri.ai.AiAssistantService.RawQuickSaleLine;
import com.tazatokri.catalog.UnitType;
import com.tazatokri.catalog.Vegetable;
import com.tazatokri.catalog.VegetableRepository;
import com.tazatokri.catalog.VegetableWords;
import com.tazatokri.catalog.VegetableWords.Guess;
import com.tazatokri.common.BadRequestException;

/**
 * Phase 4.4: a customer types or pastes a shopping list ("2 kg kanda, पाव किलो आले, 1 जुडी कोथिंबीर")
 * and gets back which vegetable and how much each line means, in the vegetable's base unit.
 *
 * Rules only: it reuses the staff Quick Sale word-matching reader and alias dictionary, and never
 * calls the AI provider. The list is not stored or logged. The shop screen turns each line into
 * pack sizes and prices from the public catalog, and the customer reviews it before anything is
 * added to the basket.
 */
@Service
public class CustomerListService {

	static final int MAX_CHARS = 1500;
	static final int MAX_LINES = 40;
	private static final int MAX_SUGGESTIONS = 3;

	private static final BigDecimal THOUSAND = BigDecimal.valueOf(1000);
	private static final BigDecimal DOZEN = BigDecimal.valueOf(12);

	/** Letters/marks on either side mean the word is part of a longer word (works for Devanagari too). */
	private static final String START = "(?<![\\p{L}\\p{M}])";
	private static final String END = "(?![\\p{L}\\p{M}])";

	private static final Pattern FRACTION = Pattern.compile("(\\d+)\\s*/\\s*(\\d+)");
	private static final Pattern DOZEN_WORD = Pattern.compile(
			"(\\d+(?:\\.\\d+)?)?\\s*" + START + "(dozen|dozens|darjan|डझन|दर्जन)" + END,
			Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);
	private static final List<Object[]> AMOUNT_WORDS = List.of(
			amountWord("0.25", "pav", "paav", "पाव"),
			amountWord("0.5", "half", "adha", "aadha", "adhi", "aadhi", "ardha", "ardhi", "अर्धा", "अर्धी", "आधा", "आधी"),
			amountWord("1.5", "dedh", "didh", "deedh", "दीड", "डेढ़", "डेढ"),
			amountWord("2.5", "adich", "adhai", "dhai", "अडीच", "ढाई"));

	public record Line(
			/** what the customer wrote on this line */
			String text,
			/** null when no vegetable matched */
			Long vegetableId,
			/** in the vegetable's base unit (kg, bunch or piece); null when unmatched */
			BigDecimal quantity,
			UnitType unit,
			/** false when the amount was guessed (no amount written, or a unit that doesn't fit) */
			boolean quantityGiven,
			/** HIGH (name or everyday word), MEDIUM (part of a name or a near spelling), UNMATCHED */
			String confidence,
			/** the number and unit as written (KG, G, BUNCH, PIECE), for when the customer picks the vegetable */
			BigDecimal writtenQuantity,
			String writtenUnit,
			/** nearest vegetables to offer, best first; empty when the name was certain */
			List<Long> suggestions) {
	}

	public record ListResult(List<Line> lines) {
	}

	private final AiAssistantService rules;
	private final VegetableRepository vegetables;

	public CustomerListService(AiAssistantService rules, VegetableRepository vegetables) {
		this.rules = rules;
		this.vegetables = vegetables;
	}

	@Transactional(readOnly = true)
	public ListResult read(String text) {
		return read(text, vegetables.findByActiveTrueOrderByNameEnAsc(), rules);
	}

	/** Pure: no database, so it can be tested directly. */
	public static ListResult read(String text, List<Vegetable> catalog, AiAssistantService rules) {
		if (text == null || text.isBlank()) {
			throw new BadRequestException("Type or paste your list first.");
		}
		if (text.length() > MAX_CHARS) {
			throw new BadRequestException("The list is too long. Please keep it under " + MAX_CHARS + " letters.");
		}
		List<RawQuickSaleLine> raw = rules.parseQuickSaleTextLocally(normalise(text));
		if (raw.size() > MAX_LINES) {
			throw new BadRequestException("The list has too many lines. Please keep it under " + MAX_LINES + ".");
		}

		List<Line> lines = new ArrayList<>();
		for (RawQuickSaleLine rl : raw) {
			CatalogMatch match = rules.matchCatalogVegetable(rl.rawItemName(), catalog);
			Vegetable v = match.matched() ? match.vegetable() : null;
			String confidence = match.confidence();
			List<Long> nearest = List.of();
			if (!"HIGH".equals(confidence)) {
				List<Guess> guesses = VegetableWords.closest(rl.rawItemName(), catalog, MAX_SUGGESTIONS);
				nearest = guesses.stream().map(g -> g.vegetable().getId()).toList();
				// A word we know but do not sell must not turn into another vegetable by itself.
				Vegetable winner = v == null && !VegetableWords.known(rl.rawItemName())
						? VegetableWords.clearWinner(guesses)
						: null;
				if (winner != null) {
					v = winner;
					confidence = "MEDIUM";
				}
			}
			if (v == null) {
				lines.add(new Line(rl.rawLineText(), null, null, null, false, "UNMATCHED", rl.quantity(), rl.rawUnit(),
						nearest));
				continue;
			}
			boolean amountWritten = !rl.rawLineText().equals(rl.rawItemName());
			BigDecimal qty = rl.quantity() != null && rl.quantity().signum() > 0 ? rl.quantity() : BigDecimal.ONE;
			String rawUnit = rl.rawUnit() == null ? "KG" : rl.rawUnit();
			boolean unitFits;
			if (v.getBaseUnit() == UnitType.KG) {
				unitFits = rawUnit.equals("KG") || rawUnit.equals("G");
				if (rawUnit.equals("G")) {
					qty = qty.divide(THOUSAND, 3, RoundingMode.HALF_UP);
				}
				qty = qty.setScale(3, RoundingMode.HALF_UP).stripTrailingZeros();
			} else {
				// Bunch / piece items: a weight can't be turned into bunches, so keep the number and flag it.
				unitFits = !rawUnit.equals("G") && !(rawUnit.equals("KG") && hasWrittenWeight(rl.rawLineText()));
				qty = qty.setScale(0, RoundingMode.HALF_UP).max(BigDecimal.ONE);
			}
			if (qty.signum() <= 0) {
				qty = BigDecimal.ONE;
				unitFits = false;
			}
			lines.add(new Line(rl.rawLineText(), v.getId(), qty, v.getBaseUnit(), amountWritten && unitFits,
					confidence, rl.quantity(), rl.rawUnit(), nearest));
		}
		return new ListResult(lines);
	}

	/** Turns everyday amounts into numbers the reader understands: "1/2" → 0.5, "पाव" → 0.25, "2 dozen" → 24 pcs. */
	static String normalise(String text) {
		String out = text;
		Matcher f = FRACTION.matcher(out);
		StringBuilder sb = new StringBuilder();
		while (f.find()) {
			BigDecimal den = new BigDecimal(f.group(2));
			String value = den.signum() == 0
					? f.group(0)
					: new BigDecimal(f.group(1)).divide(den, 3, RoundingMode.HALF_UP).stripTrailingZeros().toPlainString();
			f.appendReplacement(sb, Matcher.quoteReplacement(value));
		}
		f.appendTail(sb);
		out = sb.toString();

		Matcher d = DOZEN_WORD.matcher(out);
		sb = new StringBuilder();
		while (d.find()) {
			BigDecimal n = d.group(1) == null ? BigDecimal.ONE : new BigDecimal(d.group(1));
			String pcs = n.multiply(DOZEN).stripTrailingZeros().toPlainString() + " pcs";
			d.appendReplacement(sb, Matcher.quoteReplacement(pcs));
		}
		d.appendTail(sb);
		out = sb.toString();

		for (Object[] word : AMOUNT_WORDS) {
			out = ((Pattern) word[1]).matcher(out).replaceAll(Matcher.quoteReplacement((String) word[0]));
		}
		return out;
	}

	private static boolean hasWrittenWeight(String line) {
		return Pattern.compile("(kg|kilo|किलो|कि\\.?ग्रॅ|कि\\.?ग्रा)", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE)
				.matcher(line).find();
	}

	private static Object[] amountWord(String value, String... words) {
		return new Object[] { value, Pattern.compile(START + "(" + String.join("|", words) + ")" + END,
				Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE) };
	}
}
