package com.tazatokri.sales;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.TreeMap;

import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.tazatokri.catalog.Vegetable;
import com.tazatokri.catalog.VegetableRepository;
import com.tazatokri.common.BadRequestException;
import com.tazatokri.inventory.InventoryService;
import com.tazatokri.inventory.MovementType;
import com.tazatokri.pricing.VegetablePrice;
import com.tazatokri.pricing.VegetablePriceRepository;
import com.tazatokri.user.UserRepository;

/**
 * Saves bills that were made at the counter without internet. The goods and the money have already changed hands, so
 * the bill keeps its own time and price. The other rules stay: a bill is saved once, stock never goes below zero and a
 * closed day never changes. A bill that breaks one of them is refused with a reason and waits on the phone.
 */
@Service
public class OfflineSaleService {

	static final String STOCK_SHORT = "OFFLINE_STOCK_SHORT";
	static final String DAY_CLOSED = "OFFLINE_DAY_CLOSED";
	static final String PRICE_UNKNOWN = "OFFLINE_PRICE_UNKNOWN";

	/** A phone may still show yesterday's price list when the internet goes away. */
	private static final Duration OLD_PRICE_ALLOWED = Duration.ofHours(24);
	private static final Duration CLOCK_DIFFERENCE = Duration.ofMinutes(5);
	private static final Duration OLDEST = Duration.ofDays(7);

	private final SaleRepository sales;
	private final VegetableRepository vegetables;
	private final VegetablePriceRepository prices;
	private final UserRepository users;
	private final InventoryService inventory;
	private final Clock clock;

	public OfflineSaleService(SaleRepository sales, VegetableRepository vegetables, VegetablePriceRepository prices,
			UserRepository users, InventoryService inventory, Clock clock) {
		this.sales = sales;
		this.vegetables = vegetables;
		this.prices = prices;
		this.users = users;
		this.inventory = inventory;
		this.clock = clock;
	}

	@Transactional
	public SaleResponse save(OfflineSaleRequest req, String actorPhone) {
		// The first try may have been saved although the answer never came back.
		Optional<Sale> existing = sales.findWithDetailsByClientRef(req.clientRef());
		if (existing.isPresent()) return SaleResponse.from(existing.get(), true);

		Long userId = users.findByPhone(actorPhone).orElseThrow(() -> new BadRequestException("Unknown user")).getId();
		LocalDateTime now = LocalDateTime.now(clock);
		LocalDateTime soldAt = LocalDateTime.ofInstant(req.soldAt(), clock.getZone());
		if (soldAt.isAfter(now)) soldAt = now; // the phone's clock is fast
		LocalDateTime countedAt = req.today() ? now : soldAt;
		checkDay(countedAt.toLocalDate(), now);

		TreeMap<Long, BigDecimal> quantity = new TreeMap<>();
		Map<Long, BigDecimal> unitPrice = new HashMap<>();
		for (OfflineSaleRequest.Item i : req.items()) {
			quantity.merge(i.vegetableId(), i.quantity(), BigDecimal::add);
			BigDecimal other = unitPrice.put(i.vegetableId(), i.unitPrice());
			if (other != null && other.compareTo(i.unitPrice()) != 0) {
				throw new BadRequestException("One vegetable has two prices on this bill", PRICE_UNKNOWN);
			}
		}
		Map<Long, Vegetable> known = new HashMap<>();
		vegetables.findAllById(quantity.keySet()).forEach(v -> known.put(v.getId(), v));

		Sale sale = new Sale();
		sale.setClientRef(req.clientRef());
		sale.setPaymentMethod(req.paymentMethod());
		sale.setCreatedBy(userId);
		sale.setCreatedAt(countedAt);
		sale.setSoldOfflineAt(soldAt);
		BigDecimal total = BigDecimal.ZERO;
		List<String> shortages = new ArrayList<>();
		for (Map.Entry<Long, BigDecimal> e : quantity.entrySet()) {
			Vegetable v = known.get(e.getKey());
			if (v == null) throw new BadRequestException("Vegetable does not exist: " + e.getKey());
			BigDecimal price = unitPrice.get(v.getId());
			if (!wasShopPrice(v.getId(), price, soldAt)) {
				throw new BadRequestException(v.getNameEn() + " was never sold at ₹" + plain(price), PRICE_UNKNOWN);
			}
			BigDecimal stock = inventory.currentStock(v.getId());
			if (stock.compareTo(e.getValue()) < 0) {
				shortages.add(v.getNameEn() + ": sold " + plain(e.getValue()) + ", app has " + plain(stock));
			}
			SaleItem item = new SaleItem();
			item.setSale(sale);
			item.setVegetable(v);
			item.setQuantity(e.getValue());
			item.setUnitPrice(price);
			item.setLineTotal(e.getValue().multiply(price).setScale(2, RoundingMode.HALF_UP));
			sale.getItems().add(item);
			total = total.add(item.getLineTotal());
		}
		if (!shortages.isEmpty()) throw new BadRequestException(String.join("; ", shortages), STOCK_SHORT);
		sale.setTotalAmount(total);

		Sale saved = sales.save(sale);
		for (SaleItem item : saved.getItems()) {
			// Checks the stock once more, now with the vegetable locked.
			inventory.record(item.getVegetable().getId(), MovementType.SHOP_SALE, item.getQuantity(),
					"Sale #" + saved.getId() + " (made offline)", "SALE", saved.getId(), actorPhone);
		}
		return SaleResponse.from(saved, true);
	}

	private void checkDay(LocalDate day, LocalDateTime now) {
		if (day.atStartOfDay().isBefore(now.minus(OLDEST))) {
			throw new BadRequestException("This bill is more than 7 days old", DAY_CLOSED);
		}
		if (sales.countCashClosingsOn(day) > 0) {
			throw new BadRequestException("The cash of " + day + " is already closed", DAY_CLOSED);
		}
	}

	/** Nobody can type an own price offline: it must be one that the shop had when the bill was made. */
	private boolean wasShopPrice(Long vegetableId, BigDecimal price, LocalDateTime soldAt) {
		LocalDateTime from = soldAt.minus(OLD_PRICE_ALLOWED);
		for (VegetablePrice p : prices.findByVegetableId(vegetableId,
				PageRequest.of(0, 100, Sort.by(Sort.Direction.DESC, "id")))) {
			if (p.getCreatedAt().isAfter(soldAt.plus(CLOCK_DIFFERENCE))) continue;
			if (p.getPricePerUnit().compareTo(price) == 0) return true;
			if (p.getCreatedAt().isBefore(from)) return false; // the price that was valid before that
		}
		return false;
	}

	private static String plain(BigDecimal n) {
		return n.stripTrailingZeros().toPlainString();
	}
}
