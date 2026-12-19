package com.tazatokri.purchase;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.tazatokri.common.BadRequestException;

/** Read-only: what each supplier charged per vegetable recently, so the owner can buy from the cheapest. */
@Service
public class SupplierRateComparisonService {

	public record SupplierRate(Long supplierId, String supplierName, BigDecimal lastRate, LocalDate lastDate,
			BigDecimal lowestRate, BigDecimal averageRate, int purchases, boolean cheapestLastRate) {}

	public record VegetableRates(Long vegetableId, String vegetable, String unit, List<SupplierRate> suppliers) {}

	private final PurchaseItemRepository items;
	private final Clock clock;

	public SupplierRateComparisonService(PurchaseItemRepository items, Clock clock) {
		this.items = items;
		this.clock = clock;
	}

	@Transactional(readOnly = true)
	public List<VegetableRates> compare(int days) {
		if (days < 7 || days > 365) {
			throw new BadRequestException("Choose between 7 and 365 days");
		}
		// newest first, so the first line seen per supplier is its latest rate
		List<PurchaseItem> lines = items.findCompletedSince(LocalDate.now(clock).minusDays(days));

		Map<Long, Map<Long, List<PurchaseItem>>> byVegThenSupplier = new LinkedHashMap<>();
		for (PurchaseItem i : lines) {
			byVegThenSupplier.computeIfAbsent(i.getVegetable().getId(), k -> new LinkedHashMap<>())
					.computeIfAbsent(i.getPurchase().getSupplier().getId(), k -> new ArrayList<>())
					.add(i);
		}

		List<VegetableRates> result = new ArrayList<>();
		for (Map<Long, List<PurchaseItem>> bySupplier : byVegThenSupplier.values()) {
			List<SupplierRate> rates = new ArrayList<>();
			for (List<PurchaseItem> supplierLines : bySupplier.values()) {
				PurchaseItem latest = supplierLines.get(0);
				BigDecimal qty = BigDecimal.ZERO, cost = BigDecimal.ZERO, lowest = null;
				for (PurchaseItem l : supplierLines) {
					qty = qty.add(l.getQuantity());
					cost = cost.add(l.getQuantity().multiply(l.getRatePerUnit()));
					lowest = lowest == null || l.getRatePerUnit().compareTo(lowest) < 0 ? l.getRatePerUnit() : lowest;
				}
				BigDecimal average = qty.signum() > 0 ? cost.divide(qty, 2, RoundingMode.HALF_UP) : latest.getRatePerUnit();
				rates.add(new SupplierRate(latest.getPurchase().getSupplier().getId(),
						latest.getPurchase().getSupplier().getName(), latest.getRatePerUnit(),
						latest.getPurchase().getPurchaseDate(), lowest, average, supplierLines.size(), false));
			}
			rates.sort(Comparator.comparing(SupplierRate::lastRate).thenComparing(SupplierRate::supplierName));
			if (rates.size() > 1) {
				SupplierRate c = rates.get(0);
				rates.set(0, new SupplierRate(c.supplierId(), c.supplierName(), c.lastRate(), c.lastDate(),
						c.lowestRate(), c.averageRate(), c.purchases(), true));
			}
			PurchaseItem any = bySupplier.values().iterator().next().get(0);
			result.add(new VegetableRates(any.getVegetable().getId(), any.getVegetable().getNameEn(),
					any.getVegetable().getBaseUnit() != null ? any.getVegetable().getBaseUnit().name() : null, rates));
		}
		result.sort(Comparator.comparing(VegetableRates::vegetable));
		return result;
	}
}
