package com.tazatokri;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.springframework.security.access.prepost.PreAuthorize;

import com.tazatokri.retention.QuietRegularsService;
import com.tazatokri.retention.QuietRegularsService.Habit;
import com.tazatokri.retention.RetentionPromoController;

/** Phase 5.4: regulars gone quiet, judged against each customer's own habit. */
class QuietRegularsTests {

	private static final LocalDate TODAY = LocalDate.of(2026, 12, 23);

	/** Orders every {@code gap} days, the last one {@code since} days ago, {@code count} orders in all. */
	private static List<LocalDate> every(int gap, int since, int count) {
		List<LocalDate> d = new ArrayList<>();
		for (int i = 0; i < count; i++) d.add(TODAY.minusDays(since + (long) i * gap));
		return d;
	}

	@Test
	void aWeeklyCustomerAbsentForThreeWeeksIsFlagged() {
		List<Habit> h = QuietRegularsService.find(Map.of(1L, every(7, 21, 6)), TODAY);
		assertEquals(1, h.size());
		assertEquals(7, h.get(0).usualGapDays());
		assertEquals(21, h.get(0).daysSinceLast());
		assertEquals(TODAY.minusDays(21), h.get(0).lastOrderDate());
	}

	@Test
	void aFortnightlyCustomerAbsentForThreeWeeksIsNotYetOverdue() {
		assertTrue(QuietRegularsService.find(Map.of(2L, every(14, 21, 6)), TODAY).isEmpty()); // needs 28 days
	}

	@Test
	void aDailyCustomerMissingAFewDaysIsNotFlagged() {
		assertTrue(QuietRegularsService.find(Map.of(3L, every(1, 5, 20)), TODAY).isEmpty()); // under 10 days
		assertEquals(1, QuietRegularsService.find(Map.of(3L, every(1, 10, 20)), TODAY).size());
	}

	@Test
	void fewerThanFourOrderDaysIsNotARegular() {
		List<LocalDate> twoOrdersSameDay = new ArrayList<>(every(7, 40, 3));
		twoOrdersSameDay.add(TODAY.minusDays(40)); // second order on the same day counts once
		assertTrue(QuietRegularsService.find(Map.of(4L, twoOrdersSameDay), TODAY).isEmpty());
	}

	@Test
	void mostOverdueComparedWithHabitComesFirst() {
		List<Habit> h = QuietRegularsService.find(Map.of(
				10L, every(7, 21, 6), // 3x their gap
				11L, every(4, 20, 8), // 5x their gap
				12L, every(10, 25, 5)), TODAY); // 2.5x
		assertEquals(List.of(11L, 10L, 12L), h.stream().map(Habit::customerId).toList());
	}

	@Test
	void onlyTheOwnerCanSeeTheList() throws NoSuchMethodException {
		PreAuthorize rule = RetentionPromoController.class.getMethod("quietRegulars").getAnnotation(PreAuthorize.class);
		assertEquals("hasRole('OWNER')", rule.value());
	}
}
