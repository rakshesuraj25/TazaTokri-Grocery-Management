package com.tazatokri.pricing;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.List;
import java.util.Locale;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.tazatokri.catalog.CatalogCache;
import com.tazatokri.catalog.Vegetable;
import com.tazatokri.catalog.VegetableRepository;
import com.tazatokri.common.BadRequestException;
import com.tazatokri.common.ResourceNotFoundException;
import com.tazatokri.inventory.StockMovementRepository;
import com.tazatokri.purchase.PurchaseItemRepository;
import com.tazatokri.purchase.PurchaseItemRepository.CostSummary;
import com.tazatokri.user.UserRepository;

@Service
public class PricingService {

    private static final BigDecimal HUNDRED = BigDecimal.valueOf(100);

    private final VegetablePriceRepository prices;
    private final PurchaseItemRepository purchaseItems;
    private final VegetableRepository vegetables;
    private final UserRepository users;
    private final StockMovementRepository movements;
    private final int lookbackDays;
    private final BigDecimal wastagePercent;
    private final BigDecimal marginPercent;
    private final BigDecimal roundingStep;

    public PricingService(VegetablePriceRepository prices, PurchaseItemRepository purchaseItems,
                          VegetableRepository vegetables, UserRepository users,
                          int lookbackDays, BigDecimal wastagePercent,
                          BigDecimal marginPercent, BigDecimal roundingStep) {
        this(prices, purchaseItems, vegetables, users, null, lookbackDays, wastagePercent, marginPercent, roundingStep);
    }

    @Autowired
    public PricingService(VegetablePriceRepository prices, PurchaseItemRepository purchaseItems,
                          VegetableRepository vegetables, UserRepository users,
                          StockMovementRepository movements,
                          @Value("${app.pricing.lookback-days}") int lookbackDays,
                          @Value("${app.pricing.wastage-percent}") BigDecimal wastagePercent,
                          @Value("${app.pricing.margin-percent}") BigDecimal marginPercent,
                          @Value("${app.pricing.rounding-step}") BigDecimal roundingStep) {
        if (wastagePercent.signum() < 0 || wastagePercent.compareTo(HUNDRED) >= 0
                || marginPercent.signum() < 0 || marginPercent.compareTo(HUNDRED) >= 0
                || roundingStep.signum() <= 0 || lookbackDays < 1) {
            throw new IllegalStateException("Invalid app.pricing.* settings");
        }
        this.prices = prices;
        this.purchaseItems = purchaseItems;
        this.vegetables = vegetables;
        this.users = users;
        this.movements = movements;
        this.lookbackDays = lookbackDays;
        this.wastagePercent = wastagePercent;
        this.marginPercent = marginPercent;
        this.roundingStep = roundingStep;
    }

    /** The customers' list is kept in memory; it must be read again after a change. Optional for tests. */
    private CatalogCache catalogCache;

    @Autowired(required = false)
    public void setCatalogCache(CatalogCache catalogCache) {
        this.catalogCache = catalogCache;
    }

    private void catalogChanged() {
        if (catalogCache != null) catalogCache.changed();
    }

    /** Optional, so tests without it keep the fixed percent. */
    private RealWastage realWastage;

    @Autowired(required = false)
    public void setRealWastage(RealWastage realWastage) {
        this.realWastage = realWastage;
    }

    /** The vegetable's own wastage when the owner switched that on and there is enough to go by. */
    private BigDecimal wastageFor(Long vegetableId) {
        if (realWastage == null || !realWastage.usedForPrices()) {
            return wastagePercent;
        }
        return realWastage.percentById().getOrDefault(vegetableId, wastagePercent);
    }

    @Transactional(readOnly = true)
    public SuggestionResponse suggest(Long vegetableId) {
        Vegetable v = activeVegetable(vegetableId);
        LocalDate since = LocalDate.now().minusDays(lookbackDays);

        CostSummary s = purchaseItems.summarize(vegetableId, since);
        if (s == null || s.getTotalQty() == null || s.getTotalQty().signum() == 0) {
            throw new BadRequestException("No purchases in the last " + lookbackDays
                    + " days for " + v.getNameEn() + ". Set the price manually.");
        }

        BigDecimal avgCost = s.getTotalCost().divide(s.getTotalQty(), 4, RoundingMode.HALF_UP);

        BigDecimal wastage = wastageFor(vegetableId);
        BigDecimal wasteFactor = BigDecimal.ONE.subtract(wastage.divide(HUNDRED, 6, RoundingMode.HALF_UP));
        BigDecimal marginFactor = BigDecimal.ONE.subtract(marginPercent.divide(HUNDRED, 6, RoundingMode.HALF_UP));

        BigDecimal costWithWastage = avgCost.divide(wasteFactor, 4, RoundingMode.HALF_UP);
        BigDecimal raw = costWithWastage.divide(marginFactor, 4, RoundingMode.HALF_UP);
        BigDecimal suggested = raw.divide(roundingStep, 0, RoundingMode.CEILING)
                .multiply(roundingStep).setScale(2, RoundingMode.HALF_UP);

        BigDecimal current = prices.findFirstByVegetableIdOrderByIdDesc(vegetableId)
                .map(VegetablePrice::getPricePerUnit).orElse(null);

        return new SuggestionResponse(v.getId(), v.getNameEn(), v.getBaseUnit(), lookbackDays,
                s.getTotalQty(), avgCost, wastage, costWithWastage,
                marginPercent, suggested, current);
    }

    @Transactional
    public PriceResponse applySuggestion(Long vegetableId, String actorPhone) {
        SuggestionResponse s = suggest(vegetableId);
        return setPrice(vegetableId, s.suggestedPrice(), "Applied suggestion", PriceSource.SUGGESTED, actorPhone);
    }

    @Transactional
    public PriceResponse setPrice(Long vegetableId, BigDecimal price, String note,
                                  PriceSource source, String actorPhone) {
        Vegetable v = activeVegetable(vegetableId);
        Long userId = users.findByPhone(actorPhone)
                .orElseThrow(() -> new BadRequestException("Unknown user")).getId();
        String cleanNote = (note == null || note.isBlank()) ? null : note.trim();
        catalogChanged();
        VegetablePrice saved = prices.save(new VegetablePrice(v, price, source, cleanNote, userId));
        return PriceResponse.from(saved);
    }

    @Transactional
    public PriceResponse applyMarkdown(Long vegetableId, BigDecimal markdownPrice, String reason, String actorPhone) {
        Vegetable v = activeVegetable(vegetableId);
        if (movements != null) {
            BigDecimal currentStock = movements.currentStock(vegetableId);
            if (currentStock == null || currentStock.signum() <= 0) {
                throw new BadRequestException("Cannot apply markdown clearance price when stock is zero for " + v.getNameEn());
            }
        }
        String cleanReason = (reason == null || reason.isBlank()) ? "End-of-day clearance" : reason.trim();
        String lower = cleanReason.toLowerCase(Locale.ROOT);
        if (lower.contains("spoil") || lower.contains("rotten") || lower.contains("unfit")) {
            throw new BadRequestException("Spoiled or unfit stock must be recorded as Wastage, not sold on clearance.");
        }
        BigDecimal currentPrice = prices.findFirstByVegetableIdOrderByIdDesc(vegetableId)
                .map(VegetablePrice::getPricePerUnit).orElse(null);
        if (currentPrice != null && markdownPrice.compareTo(currentPrice) >= 0) {
            throw new BadRequestException("Markdown price (₹" + markdownPrice + ") must be lower than current price (₹" + currentPrice + ")");
        }
        String note = "Markdown: " + cleanReason + (currentPrice != null ? " (was ₹" + currentPrice + ")" : "");
        if (note.length() > 255) {
            note = note.substring(0, 255);
        }
        return setPrice(vegetableId, markdownPrice, note, PriceSource.MANUAL, actorPhone);
    }

    @Transactional(readOnly = true)
    public List<PriceResponse> currentPrices() {
        return prices.findAllCurrent().stream().map(PriceResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public List<PriceResponse> history(Long vegetableId, int page) {
        return prices.findByVegetableId(vegetableId,
                PageRequest.of(page, 20, Sort.by(Sort.Direction.DESC, "id")))
                .map(PriceResponse::from).getContent();
    }

    private Vegetable activeVegetable(Long id) {
        Vegetable v = vegetables.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Vegetable not found: " + id));
        if (!v.isActive()) {
            throw new BadRequestException("Vegetable is inactive");
        }
        return v;
    }
}