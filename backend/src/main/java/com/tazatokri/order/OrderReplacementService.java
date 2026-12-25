package com.tazatokri.order;

import java.math.BigDecimal;
import java.math.RoundingMode;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.tazatokri.catalog.Vegetable;
import com.tazatokri.catalog.VegetableRepository;
import com.tazatokri.common.BadRequestException;
import com.tazatokri.common.ResourceNotFoundException;
import com.tazatokri.inventory.InventoryService;
import com.tazatokri.inventory.MovementType;
import com.tazatokri.pricing.VegetablePrice;
import com.tazatokri.pricing.VegetablePriceRepository;

/**
 * Puts another vegetable in a confirmed order when one is not there, if the customer allowed it.
 * The customer never pays more than the vegetable they ordered would have cost.
 */
@Service
public class OrderReplacementService {

	private final CustomerOrderRepository orders;
	private final VegetableRepository vegetables;
	private final VegetablePriceRepository prices;
	private final InventoryService inventory;

	public OrderReplacementService(CustomerOrderRepository orders, VegetableRepository vegetables,
			VegetablePriceRepository prices, InventoryService inventory) {
		this.orders = orders;
		this.vegetables = vegetables;
		this.prices = prices;
		this.inventory = inventory;
	}

	@Transactional
	public OrderResponse replace(Long orderId, Long missingId, Long newId, BigDecimal quantity, String actorPhone) {
		CustomerOrder o = confirmed(orderId);
		if (o.getIfUnavailable() != IfUnavailable.REPLACE && o.getIfUnavailable() != IfUnavailable.CALL) {
			throw new BadRequestException("The customer did not allow a replacement. Pack 0 for the missing item");
		}
		OrderItem missing = item(o, missingId);
		if (missing.getReplacesVegetableId() != null || replacementOf(o, missingId) != null) {
			throw new BadRequestException("This item is already replaced");
		}
		if (o.getItems().stream().anyMatch(i -> i.getVegetable().getId().equals(newId))) {
			throw new BadRequestException("The order already has this vegetable. Choose another one");
		}
		Vegetable v = vegetables.findById(newId).filter(Vegetable::isActive)
				.orElseThrow(() -> new ResourceNotFoundException("Vegetable not found: " + newId));
		BigDecimal price = prices.findFirstByVegetableIdOrderByIdDesc(newId).map(VegetablePrice::getPricePerUnit)
				.orElseThrow(() -> new BadRequestException(v.getNameEn() + " has no price"));

		BigDecimal qty = quantity.setScale(3, RoundingMode.HALF_UP);
		BigDecimal ordered = missing.getEstimatedLineTotal();
		// Today's price, or less when that would cost more than what was ordered.
		BigDecimal unitPrice = price.min(ordered.divide(qty, 2, RoundingMode.DOWN));
		BigDecimal line = qty.multiply(unitPrice).setScale(2, RoundingMode.HALF_UP).min(ordered);

		OrderItem added = new OrderItem();
		added.setOrder(o);
		added.setVegetable(v);
		added.setQuantity(qty);
		added.setUnitPrice(unitPrice);
		added.setEstimatedLineTotal(line);
		added.setReplacesVegetableId(missingId);
		o.getItems().add(added);
		// Both lines together stay the ordered amount, so the order's total still adds up.
		missing.setEstimatedLineTotal(ordered.subtract(line));

		inventory.record(newId, MovementType.ONLINE_SALE, qty,
				"Order #" + orderId + " in place of " + missing.getVegetable().getNameEn(), "ORDER", orderId, actorPhone);
		return OrderResponse.from(orders.save(o), true);
	}

	/** Takes a wrong replacement out again. */
	@Transactional
	public OrderResponse undo(Long orderId, Long missingId, String actorPhone) {
		CustomerOrder o = confirmed(orderId);
		OrderItem missing = item(o, missingId);
		OrderItem added = replacementOf(o, missingId);
		if (added == null) throw new BadRequestException("This item is not replaced");
		missing.setEstimatedLineTotal(missing.getEstimatedLineTotal().add(added.getEstimatedLineTotal()));
		o.getItems().remove(added);
		inventory.record(added.getVegetable().getId(), MovementType.ONLINE_CANCEL_RETURN, added.getQuantity(),
				"Order #" + orderId + " replacement taken out", "ORDER", orderId, actorPhone);
		return OrderResponse.from(orders.save(o), true);
	}

	private CustomerOrder confirmed(Long id) {
		CustomerOrder o = orders.findByIdForUpdate(id)
				.orElseThrow(() -> new ResourceNotFoundException("Order not found: " + id));
		if (o.getStatus() != OrderStatus.CONFIRMED) {
			throw new BadRequestException("Items can be replaced only before packing");
		}
		return o;
	}

	private static OrderItem item(CustomerOrder o, Long vegetableId) {
		return o.getItems().stream().filter(i -> i.getVegetable().getId().equals(vegetableId)).findFirst()
				.orElseThrow(() -> new BadRequestException("This vegetable is not in the order"));
	}

	private static OrderItem replacementOf(CustomerOrder o, Long vegetableId) {
		return o.getItems().stream().filter(i -> vegetableId.equals(i.getReplacesVegetableId())).findFirst().orElse(null);
	}
}
