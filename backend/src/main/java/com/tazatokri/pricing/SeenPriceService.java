package com.tazatokri.pricing;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.tazatokri.catalog.VegetableRepository;
import com.tazatokri.common.BadRequestException;

/**
 * Selling prices the owner saw in other shops of the city. No office publishes these for Pune, so they come from
 * people. They count for a week and only steer the price suggestions: nothing here changes a price of ours.
 */
@Service
public class SeenPriceService {

	/** Vegetable prices move fast: an older one says nothing about today. */
	public static final int DAYS = 7;
	private static final int MAX_AT_ONCE = 200;
	private static final BigDecimal HIGHEST = BigDecimal.valueOf(99_999);

	public record Seen(Long vegetableId, BigDecimal price, LocalDate seenOn) {}

	/** Price 0 takes away what was saved for this vegetable. */
	public record Entry(Long vegetableId, BigDecimal price) {}

	private final SeenPriceRepository seen;
	private final VegetableRepository vegetables;
	private final Clock clock;

	public SeenPriceService(SeenPriceRepository seen, VegetableRepository vegetables, Clock clock) {
		this.seen = seen;
		this.vegetables = vegetables;
		this.clock = clock;
	}

	/** The newest price of each vegetable from the last days, by vegetable. */
	@Transactional(readOnly = true)
	public Map<Long, Seen> current() {
		Map<Long, Seen> out = new LinkedHashMap<>();
		for (SeenPrice p : seen.findBySeenOnGreaterThanEqualOrderBySeenOnAsc(since())) {
			out.put(p.getVegetableId(), new Seen(p.getVegetableId(), p.getPrice(), p.getSeenOn()));
		}
		return out;
	}

	/** Saves today's prices, all or none. */
	@Transactional
	public Map<Long, Seen> save(List<Entry> entries) {
		if (entries == null || entries.isEmpty()) throw new BadRequestException("Choose at least one price");
		if (entries.size() > MAX_AT_ONCE) throw new BadRequestException("Too many prices at once");
		Set<Long> ids = new HashSet<>();
		for (Entry e : entries) {
			if (e == null || e.vegetableId() == null || !ids.add(e.vegetableId())) {
				throw new BadRequestException("Each vegetable can be there only once");
			}
			if (e.price() == null || e.price().signum() < 0 || e.price().scale() > 2 || e.price().compareTo(HIGHEST) > 0) {
				throw new BadRequestException("The price is not possible");
			}
		}
		if (vegetables.findAllById(ids).size() != ids.size()) throw new BadRequestException("This vegetable does not exist");

		LocalDate today = LocalDate.now(clock);
		Map<Long, List<SeenPrice>> before = new HashMap<>();
		for (SeenPrice p : seen.findByVegetableIdInAndSeenOnGreaterThanEqual(ids, since())) {
			before.computeIfAbsent(p.getVegetableId(), k -> new ArrayList<>()).add(p);
		}
		List<SeenPrice> save = new ArrayList<>();
		List<SeenPrice> remove = new ArrayList<>();
		for (Entry e : entries) {
			List<SeenPrice> old = before.getOrDefault(e.vegetableId(), List.of());
			if (e.price().signum() == 0) {
				remove.addAll(old);
				continue;
			}
			SeenPrice p = old.stream().filter(o -> o.getSeenOn().equals(today)).findFirst()
					.orElseGet(() -> new SeenPrice(e.vegetableId(), today, e.price()));
			p.setPrice(e.price());
			save.add(p);
		}
		seen.deleteAll(remove);
		seen.saveAllAndFlush(save);
		return current();
	}

	private LocalDate since() {
		return LocalDate.now(clock).minusDays(DAYS - 1L);
	}
}
