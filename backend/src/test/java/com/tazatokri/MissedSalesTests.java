package com.tazatokri;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.springframework.security.access.prepost.PreAuthorize;

import com.tazatokri.catalog.UnitType;
import com.tazatokri.report.MissedSalesController;
import com.tazatokri.report.MissedSalesService;
import com.tazatokri.report.MissedSalesService.Fact;
import com.tazatokri.report.MissedSalesService.Kind;
import com.tazatokri.report.MissedSalesService.Line;
import com.tazatokri.report.MissedSalesService.Report;
import com.tazatokri.report.MissedSalesService.Switch;
import com.tazatokri.report.MissedSalesService.Veg;

class MissedSalesTests {

	private static final YearMonth DEC = YearMonth.of(2026, 12);
	private static final LocalDate TODAY = LocalDate.of(2026, 12, 23);

	private static BigDecimal d(String s) {
		return new BigDecimal(s);
	}

	private static final Map<Long, Veg> VEGS = Map.of(
			1L, new Veg(1, "Methi", "मेथी", "मेथी", UnitType.BUNCH),
			2L, new Veg(2, "Tomato", "टोमॅटो", "टमाटर", UnitType.KG),
			3L, new Veg(3, "Onion", "कांदा", "प्याज", UnitType.KG),
			4L, new Veg(4, "Coriander", "कोथिंबीर", "धनिया", UnitType.BUNCH));

	private static Fact packed(long order, long veg, String ordered, String packed, String price) {
		return new Fact(order, Kind.PACKED, veg, d(ordered), packed == null ? null : d(packed), d(price));
	}

	private static Fact cancelled(long order, Kind kind, long veg, String ordered, String price) {
		return new Fact(order, kind, veg, d(ordered), null, d(price));
	}

	private static Line line(Report r, long veg) {
		return r.lines().stream().filter(l -> l.vegetableId() == veg).findFirst().orElseThrow();
	}

	@Test
	void countsEveryKindOfMissedSale() {
		List<Fact> facts = List.of(
				// order 10: methi 4 bunches ordered, 1 packed -> 3 short at 20 = 60; tomato packed in full
				packed(10, 1, "4", "1", "20"), packed(10, 2, "2", "2", "40"),
				// order 11: tomato not packed at all (1.5 kg at 40 = 60); onion packed 0.2 kg over (0.2 x 30 = 6)
				packed(11, 2, "1.5", "0", "40"), packed(11, 3, "1", "1.2", "30"),
				// order 12 cancelled by the shop: methi 2 x 20 = 40
				cancelled(12, Kind.SHOP_CANCELLED, 1, "2", "20"),
				// order 13 cancelled by the customer: onion 2 x 30 = 60
				cancelled(13, Kind.CUSTOMER_CANCELLED, 3, "2", "30"),
				// order 14 payment ran out of time: methi 1 x 20, tomato 0.5 x 40
				cancelled(14, Kind.PAYMENT_EXPIRED, 1, "1", "20"), cancelled(14, Kind.PAYMENT_EXPIRED, 2, "0.5", "40"));

		Report r = MissedSalesService.build(DEC, TODAY, facts, VEGS, Map.of(), null, 2, d("35"));

		Line methi = line(r, 1);
		assertEquals(0, d("3").compareTo(methi.shortPackedQty()));
		assertEquals(0, d("60").compareTo(methi.shortPackedAmount()));
		assertEquals(0, d("40").compareTo(methi.shopCancelledAmount()));
		assertEquals(0, d("20").compareTo(methi.expiredAmount()));
		assertEquals(0, d("120").compareTo(methi.missedAmount()));
		assertEquals(3, methi.ordersAffected()); // 10, 12, 14

		Line tomato = line(r, 2);
		assertEquals(0, d("1.5").compareTo(tomato.notPackedQty()));
		assertEquals(0, d("60").compareTo(tomato.notPackedAmount()));
		assertEquals(0, d("0").compareTo(tomato.shortPackedAmount())); // fully packed line is not missed
		assertEquals(0, d("80").compareTo(tomato.missedAmount())); // 60 + 20 expired

		Line onion = line(r, 3);
		assertEquals(0, d("60").compareTo(onion.customerCancelledAmount()));
		assertEquals(0, d("60").compareTo(onion.missedAmount())); // over-packing is not a missed sale

		assertEquals(List.of(1L, 2L, 3L), r.lines().stream().map(Line::vegetableId).toList()); // biggest first
		assertEquals(0, d("260").compareTo(r.totals().missedAmount()));
		assertEquals(0, d("6").compareTo(r.totals().packedExtraAmount()));
		assertEquals(5, r.totals().ordersAffected()); // 10, 11, 12, 13, 14
		assertEquals(1, r.totals().shopCancelledOrders());
		assertEquals(1, r.totals().customerCancelledOrders());
		assertEquals(1, r.totals().expiredOrders());
		assertEquals(2, r.totals().complaints());
		assertEquals(0, d("35").compareTo(r.totals().complaintRefunds()));
		assertEquals(LocalDate.of(2026, 12, 31), r.to());
	}

	@Test
	void nothingMissedGivesAnEmptyList() {
		Report r = MissedSalesService.build(DEC, TODAY, List.of(packed(1, 2, "1", "1", "40")), VEGS, Map.of(),
				null, 0, BigDecimal.ZERO);
		assertTrue(r.lines().isEmpty());
		assertEquals(0, BigDecimal.ZERO.compareTo(r.totals().missedAmount()));
		assertNull(r.availabilityHistoryFrom());
	}

	@Test
	void countsDaysAnItemWasSwitchedOff() {
		// off on 5 Dec 18:00, on again 7 Dec 09:00 -> days 5, 6, 7 count
		List<Switch> coriander = List.of(new Switch(LocalDateTime.of(2026, 12, 5, 18, 0), false),
				new Switch(LocalDateTime.of(2026, 12, 7, 9, 0), true));
		Report r = MissedSalesService.build(DEC, TODAY, List.of(), VEGS, Map.of(4L, coriander),
				LocalDate.of(2026, 12, 5), 0, BigDecimal.ZERO);

		Line l = line(r, 4);
		assertEquals(3, l.unavailableDays());
		assertEquals(0, BigDecimal.ZERO.compareTo(l.missedAmount())); // shown even with no money missed
		assertEquals(LocalDate.of(2026, 12, 5), r.availabilityHistoryFrom());
	}

	@Test
	void anItemStillOffIsCountedOnlyUpToToday() {
		// switched off in November and never back: every December day up to the 23rd
		List<Switch> off = List.of(new Switch(LocalDateTime.of(2026, 11, 20, 10, 0), false));
		Report r = MissedSalesService.build(DEC, TODAY, List.of(), VEGS, Map.of(1L, off), null, 0, BigDecimal.ZERO);
		assertEquals(23, line(r, 1).unavailableDays());
	}

	@Test
	void onlyTheOwnerCanSeeIt() throws Exception {
		PreAuthorize rule = MissedSalesController.class.getMethod("missedSales", String.class)
				.getAnnotation(PreAuthorize.class);
		assertEquals("hasRole('OWNER')", rule.value());
	}
}
