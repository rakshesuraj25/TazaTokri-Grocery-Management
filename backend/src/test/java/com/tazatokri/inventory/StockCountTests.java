package com.tazatokri.inventory;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.stream.LongStream;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.prepost.PreAuthorize;

import com.tazatokri.catalog.UnitType;
import com.tazatokri.catalog.Vegetable;
import com.tazatokri.catalog.VegetableRepository;
import com.tazatokri.common.DuplicateResourceException;
import com.tazatokri.pricing.VegetablePrice;
import com.tazatokri.pricing.VegetablePriceRepository;
import com.tazatokri.user.User;
import com.tazatokri.user.UserRepository;

/** The daily count: which ten to count, and that only the owner's yes changes the stock. */
class StockCountTests {

	private static final Clock CLOCK = Clock.fixed(Instant.parse("2026-12-25T04:00:00Z"), ZoneId.of("Asia/Kolkata"));
	private static final LocalDate TODAY = LocalDate.of(2026, 12, 25);
	private static final String STAFF = "9000000002";

	private final StockCountRepository counts = mock(StockCountRepository.class);
	private final InventoryService inventory = mock(InventoryService.class);
	private final StockMovementRepository movements = mock(StockMovementRepository.class);
	private final VegetableRepository vegetables = mock(VegetableRepository.class);
	private final VegetablePriceRepository prices = mock(VegetablePriceRepository.class);
	private final UserRepository users = mock(UserRepository.class);
	private final StockCountService service = new StockCountService(counts, inventory, movements, vegetables, prices, users,
			CLOCK);

	private final List<Vegetable> shop = LongStream.rangeClosed(1, 14).mapToObj(StockCountTests::veg).toList();

	private static BigDecimal d(String s) {
		return new BigDecimal(s);
	}

	private static Vegetable veg(long id) {
		Vegetable v = new Vegetable();
		v.setId(id);
		v.setNameEn("Veg " + (char) ('A' + id - 1));
		v.setBaseUnit(UnitType.KG);
		return v;
	}

	record Qty(Long getVegetableId, String getName, BigDecimal getQty) implements StockMovementRepository.VegetableQty {}

	record TypeQty(Long getVegetableId, MovementType getType, BigDecimal getQty)
			implements StockMovementRepository.VegetableTypeQty {}

	@BeforeEach
	void shop() {
		User person = mock(User.class);
		when(person.getId()).thenReturn(5L);
		when(users.findByPhone(anyString())).thenReturn(Optional.of(person));
		when(vegetables.findByActiveTrueOrderByNameEnAsc()).thenReturn(shop);
		shop.forEach(v -> {
			v.setActive(true);
			when(vegetables.findByIdForUpdate(v.getId())).thenReturn(Optional.of(v));
		});
		when(prices.findAllCurrent())
				.thenReturn(shop.stream().map(v -> new VegetablePrice(v, d("10"), null, null, null)).toList());
		when(movements.stockForVegetables(any()))
				.thenReturn(shop.stream().map(v -> (StockMovementRepository.VegetableQty) new Qty(v.getId(), "", d("5"))).toList());
		when(movements.movementsForVegetablesBetween(any(), any(), any())).thenReturn(List.of());
		when(movements.wastageBetween(any(), any())).thenReturn(List.of());
		when(counts.findByCountedOnGreaterThanEqualOrderByIdAsc(any())).thenReturn(List.of());
		when(counts.save(any())).thenAnswer(i -> i.getArgument(0));
	}

	@Test
	void listsTheTenRiskiestAndSaysWhy() {
		when(movements.movementsForVegetablesBetween(any(), any(), any())).thenReturn(List.of(
				new TypeQty(3L, MovementType.SHOP_SALE, d("-70")), new TypeQty(3L, MovementType.SHOP_SALE_CANCEL_RETURN, d("7")),
				new TypeQty(4L, MovementType.ONLINE_SALE, d("-7"))));
		when(movements.wastageBetween(any(), any())).thenReturn(List.of(new Qty(9L, "", d("-60"))));

		List<StockCountService.Item> list = service.today();
		assertEquals(10, list.size());
		assertEquals(List.of(3L, 9L, 4L), list.subList(0, 3).stream().map(StockCountService.Item::vegetableId).toList());
		assertEquals(StockCountService.Reason.SELLS_A_LOT, list.get(0).reason());
		assertEquals(StockCountService.Reason.WASTED, list.get(1).reason());
		assertEquals(StockCountService.Reason.NOT_COUNTED, list.get(3).reason());
		assertNull(list.get(0).count(), "the app's number is not shown before counting");
	}

	@Test
	void countedItemsStayOnTheListAndRecentOnesWaitTheirTurn() {
		when(movements.movementsForVegetablesBetween(any(), any(), any())).thenReturn(List.of(
				new TypeQty(1L, MovementType.SHOP_SALE, d("-70")), new TypeQty(2L, MovementType.SHOP_SALE, d("-35")),
				new TypeQty(3L, MovementType.SHOP_SALE, d("-14"))));
		when(counts.findByCountedOnGreaterThanEqualOrderByIdAsc(any())).thenReturn(List.of(
				new StockCount(1L, TODAY.minusDays(1).atTime(9, 0), 5L, d("5"), d("5")),
				new StockCount(2L, TODAY.atTime(9, 0), 5L, d("5"), d("5"))));

		List<StockCountService.Item> list = service.today();
		assertEquals(10, list.size());
		// 3 (not counted) goes before 1, which sells five times more but was counted yesterday
		assertEquals(3L, list.get(0).vegetableId());
		assertEquals(1L, list.get(1).vegetableId());
		assertEquals(TODAY.minusDays(1), list.get(1).lastCountedOn());
		assertEquals(2L, list.get(9).vegetableId());
		assertEquals(StockCount.Status.MATCHED, list.get(9).count().status());
	}

	@Test
	void staffCountWaitsForTheOwner() {
		when(movements.currentStock(1L)).thenReturn(d("5.000"));
		StockCountService.Count c = service.count(1L, d("4.2"), STAFF, false);
		assertEquals(StockCount.Status.WAITING, c.status());
		assertEquals(0, d("-0.8").compareTo(c.difference()));
		verify(counts).replaceWaiting(1L);
		verify(inventory, never()).record(any(), any(), any(), any(), any(), any(), any());
	}

	@Test
	void theRightNumberNeedsNobody() {
		when(movements.currentStock(1L)).thenReturn(d("5.000"));
		assertEquals(StockCount.Status.MATCHED, service.count(1L, d("5"), STAFF, false).status());
		verify(inventory, never()).record(any(), any(), any(), any(), any(), any(), any());
	}

	@Test
	void ownersCountIsAppliedAtOnce() {
		when(movements.currentStock(1L)).thenReturn(d("5.000"));
		when(counts.decide(any(), eq(StockCount.Status.ACCEPTED), any(), any())).thenReturn(1);
		assertEquals(StockCount.Status.ACCEPTED, service.count(1L, d("6"), "9000000001", true).status());
		verify(inventory).record(eq(1L), eq(MovementType.ADJUSTMENT), eq(d("1.000")), any(), eq("STOCK_COUNT"), any(),
				eq("9000000001"));
	}

	@Test
	void acceptingTwiceChangesTheStockOnce() {
		StockCount c = new StockCount(1L, LocalDateTime.now(CLOCK), 5L, d("5"), d("4"));
		when(counts.findById(7L)).thenReturn(Optional.of(c));
		List<Integer> answers = new ArrayList<>(List.of(1, 0));
		when(counts.decide(any(), any(), any(), any())).thenAnswer(i -> answers.remove(0));
		service.accept(7L, "9000000001");
		assertThrows(DuplicateResourceException.class, () -> service.accept(7L, "9000000001"));
		verify(inventory).record(eq(1L), eq(MovementType.ADJUSTMENT), eq(d("-1")), any(), any(), any(), any());
	}

	@Test
	void onlyTheOwnerDecides() throws Exception {
		for (String name : List.of("accept", "reject")) {
			var m = StockCountController.class.getMethod(name, Long.class, org.springframework.security.core.Authentication.class);
			assertEquals("hasRole('OWNER')", m.getAnnotation(PreAuthorize.class).value());
		}
		assertTrue(StockCountController.class.getMethod("waiting").getAnnotation(PreAuthorize.class).value().contains("OWNER"));
	}
}
