package com.tazatokri.sales;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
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
import java.util.Arrays;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageImpl;

import com.tazatokri.catalog.UnitType;
import com.tazatokri.catalog.Vegetable;
import com.tazatokri.catalog.VegetableRepository;
import com.tazatokri.common.BadRequestException;
import com.tazatokri.inventory.InventoryService;
import com.tazatokri.inventory.MovementType;
import com.tazatokri.pricing.VegetablePrice;
import com.tazatokri.pricing.VegetablePriceRepository;
import com.tazatokri.user.User;
import com.tazatokri.user.UserRepository;

class OfflineSaleServiceTests {

	private static final ZoneId IST = ZoneId.of("Asia/Kolkata");
	private static final LocalDateTime NOW = LocalDateTime.of(2027, 1, 10, 18, 0);
	private static final String STAFF = "9000000001";

	private final SaleRepository sales = mock(SaleRepository.class);
	private final VegetableRepository vegetables = mock(VegetableRepository.class);
	private final VegetablePriceRepository prices = mock(VegetablePriceRepository.class);
	private final UserRepository users = mock(UserRepository.class);
	private final InventoryService inventory = mock(InventoryService.class);
	private final OfflineSaleService service = new OfflineSaleService(sales, vegetables, prices, users, inventory,
			Clock.fixed(NOW.atZone(IST).toInstant(), IST));

	private static BigDecimal d(String s) {
		return new BigDecimal(s);
	}

	private static Instant at(LocalDateTime t) {
		return t.atZone(IST).toInstant();
	}

	private static VegetablePrice price(String amount, LocalDateTime since) {
		VegetablePrice p = mock(VegetablePrice.class);
		when(p.getPricePerUnit()).thenReturn(d(amount));
		when(p.getCreatedAt()).thenReturn(since);
		return p;
	}

	private static OfflineSaleRequest.Item item(String quantity, String price) {
		return new OfflineSaleRequest.Item(1L, d(quantity), d(price));
	}

	private SaleResponse save(LocalDateTime soldAt, boolean today, OfflineSaleRequest.Item... items) {
		return service.save(new OfflineSaleRequest("ref-1", SalePaymentMethod.CASH, at(soldAt), today,
				Arrays.asList(items)), STAFF);
	}

	private String refusal(LocalDateTime soldAt, OfflineSaleRequest.Item... items) {
		String code = assertThrows(BadRequestException.class, () -> save(soldAt, false, items)).getCode();
		verify(sales, never()).save(any());
		verify(inventory, never()).record(any(), any(), any(), any(), any(), any(), any());
		return code;
	}

	@BeforeEach
	void shop() {
		Vegetable tomato = new Vegetable();
		tomato.setId(1L);
		tomato.setNameEn("Tomato");
		tomato.setBaseUnit(UnitType.KG);
		tomato.setActive(true);
		tomato.setAvailable(false); // switched off later; these were already sold
		when(vegetables.findAllById(any())).thenReturn(List.of(tomato));
		User staff = new User();
		staff.setId(7L);
		when(users.findByPhone(anyString())).thenReturn(Optional.of(staff));
		when(sales.findWithDetailsByClientRef(anyString())).thenReturn(Optional.empty());
		when(sales.save(any())).thenAnswer(a -> {
			Sale s = a.getArgument(0);
			s.setId(55L);
			return s;
		});
		when(inventory.currentStock(1L)).thenReturn(d("5"));
		// 40 since 5 January, 44 since 9 January 12:00, 50 since today 17:00
		List<VegetablePrice> history = List.of(price("50", NOW.minusHours(1)),
				price("44", LocalDateTime.of(2027, 1, 9, 12, 0)), price("40", LocalDateTime.of(2027, 1, 5, 8, 0)),
				price("30", LocalDateTime.of(2027, 1, 1, 8, 0)));
		when(prices.findByVegetableId(anyLong(), any())).thenReturn(new PageImpl<>(history));
	}

	@Test
	void keepsTheTimeAndThePriceOfTheRealSale() {
		LocalDateTime soldAt = NOW.minusHours(3);
		SaleResponse r = save(soldAt, false, item("1.250", "44"), item("0.250", "44.00"));
		assertEquals(0, d("66.00").compareTo(r.totalAmount()), "1.5 kg at the price of that time, not at 50");
		assertEquals(soldAt, r.createdAt());
		verify(inventory).record(eq(1L), eq(MovementType.SHOP_SALE), eq(d("1.500")), anyString(), eq("SALE"), eq(55L),
				eq(STAFF));
	}

	@Test
	void theSameBillIsSavedOnlyOnce() {
		Sale saved = new Sale();
		saved.setId(12L);
		saved.setTotalAmount(d("44"));
		saved.setPaymentMethod(SalePaymentMethod.CASH);
		when(sales.findWithDetailsByClientRef("ref-1")).thenReturn(Optional.of(saved));
		assertEquals(12L, save(NOW.minusHours(1), false, item("1", "44")).id());
		verify(sales, never()).save(any());
		verify(inventory, never()).record(any(), any(), any(), any(), any(), any(), any());
	}

	@Test
	void onlyAPriceTheShopReallyHadIsAccepted() {
		LocalDateTime soldAt = NOW.minusHours(3);
		assertEquals(OfflineSaleService.PRICE_UNKNOWN, refusal(soldAt, item("1", "10")));
		assertEquals(OfflineSaleService.PRICE_UNKNOWN, refusal(soldAt, item("1", "50")), "50 came later");
		assertEquals(OfflineSaleService.PRICE_UNKNOWN, refusal(soldAt, item("1", "30")), "30 was over long ago");
		assertEquals(OfflineSaleService.PRICE_UNKNOWN, refusal(soldAt, item("1", "44"), item("1", "40")));
	}

	@Test
	void thePhoneMayStillShowYesterdaysPrice() {
		assertEquals(0, d("40").compareTo(save(LocalDateTime.of(2027, 1, 10, 9, 0), false, item("1", "40")).totalAmount()));
	}

	@Test
	void stockNeverGoesBelowZeroAndTheReasonNamesTheVegetable() {
		BadRequestException e = assertThrows(BadRequestException.class,
				() -> save(NOW.minusHours(1), false, item("6", "44")));
		assertEquals(OfflineSaleService.STOCK_SHORT, e.getCode());
		assertEquals("Tomato: sold 6, app has 5", e.getMessage());
		verify(sales, never()).save(any());
	}

	@Test
	void aClosedDayDoesNotChangeButTheOwnerCanCountTheBillToday() {
		LocalDateTime yesterday = LocalDateTime.of(2027, 1, 9, 20, 0);
		when(sales.countCashClosingsOn(LocalDate.of(2027, 1, 9))).thenReturn(1L);
		assertEquals(OfflineSaleService.DAY_CLOSED, refusal(yesterday, item("1", "44")));
		assertEquals(OfflineSaleService.DAY_CLOSED, refusal(NOW.minusDays(9), item("1", "44")));
		assertEquals(NOW, save(yesterday, true, item("1", "44")).createdAt());
	}

	@Test
	void aFastPhoneClockDoesNotPutTheBillInTheFuture() {
		assertEquals(NOW, save(NOW.plusHours(2), false, item("1", "50")).createdAt());
	}
}
