package com.tazatokri.pricing;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Arrays;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.security.access.prepost.PreAuthorize;

import com.tazatokri.catalog.Vegetable;
import com.tazatokri.catalog.VegetableRepository;
import com.tazatokri.common.BadRequestException;

/** Prices from other shops: only the owner saves them, they count for a week, and they change no price of ours. */
class SeenPriceTests {

	private static final Clock CLOCK = Clock.fixed(Instant.parse("2026-12-29T14:00:00Z"), ZoneId.of("Asia/Kolkata"));
	private static final LocalDate TODAY = LocalDate.of(2026, 12, 29);

	private final SeenPriceRepository seen = mock(SeenPriceRepository.class);
	private final VegetableRepository vegetables = mock(VegetableRepository.class);
	private final SeenPriceService service = new SeenPriceService(seen, vegetables, CLOCK);

	private static BigDecimal d(String s) {
		return new BigDecimal(s);
	}

	private static SeenPriceService.Entry entry(long id, String price) {
		return new SeenPriceService.Entry(id, price == null ? null : d(price));
	}

	@BeforeEach
	void shop() {
		when(vegetables.findAllById(any())).thenAnswer(i -> {
			Iterable<Long> ids = i.getArgument(0);
			return java.util.stream.StreamSupport.stream(ids.spliterator(), false).filter(id -> id < 100).map(id -> new Vegetable()).toList();
		});
	}

	@Test
	void theNewestPriceOfTheLastWeekCounts() {
		when(seen.findBySeenOnGreaterThanEqualOrderBySeenOnAsc(LocalDate.of(2026, 12, 23))).thenReturn(List.of(
				new SeenPrice(1L, TODAY.minusDays(5), d("30")), new SeenPrice(1L, TODAY.minusDays(1), d("35"))));
		assertThat(service.current().get(1L)).isEqualTo(new SeenPriceService.Seen(1L, d("35"), TODAY.minusDays(1)));
	}

	@Test
	void aSecondPriceOnTheSameDayReplacesTheFirst() {
		SeenPrice today = new SeenPrice(1L, TODAY, d("30"));
		when(seen.findByVegetableIdInAndSeenOnGreaterThanEqual(any(), any())).thenReturn(List.of(today));
		service.save(List.of(entry(1, "34"), entry(2, "18")));
		@SuppressWarnings("unchecked")
		ArgumentCaptor<List<SeenPrice>> saved = ArgumentCaptor.forClass(List.class);
		verify(seen).saveAllAndFlush(saved.capture());
		assertThat(saved.getValue()).hasSize(2).contains(today);
		assertThat(today.getPrice()).isEqualByComparingTo("34");
		assertThat(saved.getValue()).allMatch(p -> p.getSeenOn().equals(TODAY));
	}

	@Test
	void zeroTakesAPriceAway() {
		List<SeenPrice> old = List.of(new SeenPrice(1L, TODAY.minusDays(2), d("300")));
		when(seen.findByVegetableIdInAndSeenOnGreaterThanEqual(any(), any())).thenReturn(old);
		service.save(List.of(entry(1, "0")));
		verify(seen).deleteAll(old);
	}

	@Test
	void impossiblePricesAreRefused() {
		for (List<SeenPriceService.Entry> bad : Arrays.<List<SeenPriceService.Entry>>asList(null, List.of(), List.of(entry(1, "-1")),
				List.of(entry(1, null)), List.of(entry(1, "3.456")), List.of(entry(1, "100000")),
				List.of(entry(1, "5"), entry(1, "6")), List.of(entry(500, "5")))) {
			assertThatThrownBy(() -> service.save(bad)).isInstanceOf(BadRequestException.class);
		}
		verify(seen, never()).saveAllAndFlush(any());
	}

	@Test
	void onlyTheOwnerMayUseIt() {
		assertThat(SeenPriceController.class.getAnnotation(PreAuthorize.class).value()).isEqualTo("hasRole('OWNER')");
	}
}
