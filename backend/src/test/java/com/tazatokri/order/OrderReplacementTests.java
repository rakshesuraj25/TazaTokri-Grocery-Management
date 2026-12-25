package com.tazatokri.order;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import com.tazatokri.catalog.UnitType;
import com.tazatokri.catalog.Vegetable;
import com.tazatokri.catalog.VegetableRepository;
import com.tazatokri.common.BadRequestException;
import com.tazatokri.inventory.InventoryService;
import com.tazatokri.inventory.MovementType;
import com.tazatokri.pricing.VegetablePrice;
import com.tazatokri.pricing.VegetablePriceRepository;
import com.tazatokri.shop.ShopRulesService.CounterReserve;

/** A replacement needs the customer's yes and never costs more than the item they ordered. */
class OrderReplacementTests {

	private static final String STAFF = "9000000002";

	private final CustomerOrderRepository orders = mock(CustomerOrderRepository.class);
	private final VegetableRepository vegetables = mock(VegetableRepository.class);
	private final VegetablePriceRepository prices = mock(VegetablePriceRepository.class);
	private final InventoryService inventory = mock(InventoryService.class);
	private final OrderReplacementService service = new OrderReplacementService(orders, vegetables, prices, inventory);

	private final Vegetable tomato = veg(1, "Tomato");
	private final Vegetable onion = veg(2, "Onion");
	private final Vegetable okra = veg(3, "Okra");
	private CustomerOrder order;

	private static BigDecimal d(String s) {
		return new BigDecimal(s);
	}

	private static Vegetable veg(long id, String name) {
		Vegetable v = new Vegetable();
		v.setId(id);
		v.setNameEn(name);
		v.setBaseUnit(UnitType.KG);
		v.setActive(true);
		return v;
	}

	private void add(Vegetable v, String qty, String price, String line) {
		OrderItem i = new OrderItem();
		i.setOrder(order);
		i.setVegetable(v);
		i.setQuantity(d(qty));
		i.setUnitPrice(d(price));
		i.setEstimatedLineTotal(d(line));
		order.getItems().add(i);
	}

	@BeforeEach
	void order() {
		order = new CustomerOrder();
		order.setId(9L);
		order.setStatus(OrderStatus.CONFIRMED);
		order.setPaymentMethod(OrderPaymentMethod.COD);
		order.setIfUnavailable(IfUnavailable.REPLACE);
		add(tomato, "1.000", "40.00", "40.00");
		add(onion, "2.000", "30.00", "60.00");
		when(orders.findByIdForUpdate(9L)).thenReturn(Optional.of(order));
		when(orders.save(any())).thenAnswer(i -> i.getArgument(0));
		when(vegetables.findById(3L)).thenReturn(Optional.of(okra));
	}

	private void okraCosts(String price) {
		when(prices.findFirstByVegetableIdOrderByIdDesc(3L))
				.thenReturn(Optional.of(new VegetablePrice(okra, d(price), null, null, null)));
	}

	private BigDecimal total() {
		return order.getItems().stream().map(OrderItem::getEstimatedLineTotal).reduce(BigDecimal.ZERO, BigDecimal::add);
	}

	@Test
	void aDearerVegetableCostsNoMoreThanTheOrderedOne() {
		okraCosts("90");
		OrderResponse r = service.replace(9L, 1L, 3L, d("1"), STAFF);
		OrderResponse.Item added = r.items().get(2);
		assertEquals(d("40.00"), added.unitPrice());
		assertEquals(1L, added.replacesVegetableId());
		assertEquals(0, d("100").compareTo(total()));
		verify(inventory).record(eq(3L), eq(MovementType.ONLINE_SALE), eq(d("1.000")), any(), eq("ORDER"), eq(9L), eq(STAFF));
	}

	@Test
	void aCheaperVegetableCostsItsOwnPrice() {
		okraCosts("25");
		OrderResponse r = service.replace(9L, 1L, 3L, d("1"), STAFF);
		assertEquals(d("25"), r.items().get(2).unitPrice());
		assertEquals(0, d("15").compareTo(r.items().get(0).estimatedLineTotal()));
		assertEquals(0, d("100").compareTo(total()));
	}

	@Test
	void undoPutsTheOrderBackAsItWas() {
		okraCosts("25");
		service.replace(9L, 1L, 3L, d("1"), STAFF);
		service.undo(9L, 1L, STAFF);
		assertEquals(2, order.getItems().size());
		assertEquals(0, d("40").compareTo(order.getItems().get(0).getEstimatedLineTotal()));
		verify(inventory).record(eq(3L), eq(MovementType.ONLINE_CANCEL_RETURN), eq(d("1.000")), any(), any(), any(), any());
	}

	@Test
	void refusesWithoutTheCustomersYesAndAfterPacking() {
		okraCosts("25");
		for (IfUnavailable choice : new IfUnavailable[] { null, IfUnavailable.REMOVE }) {
			order.setIfUnavailable(choice);
			assertThrows(BadRequestException.class, () -> service.replace(9L, 1L, 3L, d("1"), STAFF));
		}
		order.setIfUnavailable(IfUnavailable.CALL);
		order.setStatus(OrderStatus.PACKED);
		assertThrows(BadRequestException.class, () -> service.replace(9L, 1L, 3L, d("1"), STAFF));
		verify(inventory, never()).record(any(), any(), any(), any(), any(), any(), any());
	}

	@Test
	void refusesAVegetableThatIsAlreadyInTheOrderAndASecondReplacement() {
		okraCosts("25");
		assertThrows(BadRequestException.class, () -> service.replace(9L, 1L, 2L, d("1"), STAFF));
		service.replace(9L, 1L, 3L, d("1"), STAFF);
		assertThrows(BadRequestException.class, () -> service.replace(9L, 1L, 3L, d("1"), STAFF));
	}

	@Test
	void theCounterKeepsItsPart() {
		CounterReserve r = new CounterReserve(d("2"), BigDecimal.ZERO, d("6"));
		assertEquals(0, d("3").compareTo(r.online(UnitType.KG, d("5"))));
		assertEquals(0, r.online(UnitType.KG, d("1.5")).signum());
		assertEquals(d("-1"), r.online(UnitType.BUNCH, d("-1")), "nothing kept: the stock as it is");
		assertTrue(CounterReserve.NONE.online(UnitType.PIECE, d("4")).compareTo(d("4")) == 0);
	}
}
