package com.tazatokri.order;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.util.Optional;

import org.junit.jupiter.api.Test;

import com.tazatokri.common.BadRequestException;
import com.tazatokri.shop.ShopRules;
import com.tazatokri.shop.ShopRulesService;

class FirstCashLimitTests {

	private final ShopRulesService rules = mock(ShopRulesService.class);
	private final CustomerOrderRepository orders = mock(CustomerOrderRepository.class);
	private final FirstCashLimit limit = new FirstCashLimit(rules, orders);

	private void ownerSets(String amount) {
		ShopRules r = new ShopRules();
		r.setFirstCashLimit(new BigDecimal(amount));
		when(rules.current()).thenReturn(r);
	}

	@Test
	void nothingChangesUntilTheOwnerSetsALimit() {
		when(rules.current()).thenReturn(new ShopRules());
		assertEquals(Optional.empty(), limit.left(3L));
		assertDoesNotThrow(() -> limit.check(3L, new BigDecimal("9000")));
	}

	@Test
	void aNewCustomerMayOrderUpToTheLimit() {
		ownerSets("500.00");
		assertDoesNotThrow(() -> limit.check(3L, new BigDecimal("500.00")));
		BadRequestException e = assertThrows(BadRequestException.class, () -> limit.check(3L, new BigDecimal("500.01")));
		assertEquals("Until your first delivery, cash orders can be up to ₹500. Please pay online or order less.",
				e.getMessage());
	}

	@Test
	void severalSmallOrdersCountTogether() {
		ownerSets("500");
		when(orders.openCashTotal(3L)).thenReturn(new BigDecimal("350.00"));
		assertEquals(new BigDecimal("150.00"), limit.left(3L).orElseThrow());
		assertThrows(BadRequestException.class, () -> limit.check(3L, new BigDecimal("200")));
		when(orders.openCashTotal(3L)).thenReturn(new BigDecimal("620.00"));
		assertEquals(0, limit.left(3L).orElseThrow().signum());
	}

	@Test
	void aCustomerWithADeliveredOrderHasNoLimit() {
		ownerSets("500");
		when(orders.existsByCustomerIdAndStatus(3L, OrderStatus.DELIVERED)).thenReturn(true);
		assertEquals(Optional.empty(), limit.left(3L));
	}
}
