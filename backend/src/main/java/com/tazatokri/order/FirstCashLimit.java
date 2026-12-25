package com.tazatokri.order;

import java.math.BigDecimal;
import java.util.Optional;

import org.springframework.stereotype.Service;

import com.tazatokri.common.BadRequestException;
import com.tazatokri.shop.ShopRulesService;

/**
 * The owner's limit on cash orders from someone who never received an order before (0 = no limit). Orders still on
 * their way count too, so the limit cannot be passed by placing several small orders.
 */
@Service
public class FirstCashLimit {

	private final ShopRulesService rules;
	private final CustomerOrderRepository orders;

	public FirstCashLimit(ShopRulesService rules, CustomerOrderRepository orders) {
		this.rules = rules;
		this.orders = orders;
	}

	/** How much this customer may still order with cash; empty when there is no limit for them. */
	public Optional<BigDecimal> left(Long customerId) {
		BigDecimal limit = rules.current().getFirstCashLimit();
		if (limit == null || limit.signum() <= 0
				|| orders.existsByCustomerIdAndStatus(customerId, OrderStatus.DELIVERED)) {
			return Optional.empty();
		}
		BigDecimal open = orders.openCashTotal(customerId);
		return Optional.of((open == null ? limit : limit.subtract(open)).max(BigDecimal.ZERO));
	}

	public void check(Long customerId, BigDecimal orderTotal) {
		left(customerId).filter(left -> orderTotal.compareTo(left) > 0).ifPresent(left -> {
			throw new BadRequestException("Until your first delivery, cash orders can be up to ₹"
					+ left.stripTrailingZeros().toPlainString() + ". Please pay online or order less.");
		});
	}
}
