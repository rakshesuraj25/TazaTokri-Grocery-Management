package com.tazatokri.catalog;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import com.tazatokri.delivery.DeliveryRules;

public record VegetableResponse(Long id, String nameEn, String nameMr, String nameHi,
        String imageUrl, Long categoryId, String categoryName, UnitType baseUnit,
        boolean active, boolean available, List<UnitResponse> units,
        /** Where it came from, as customers see it: empty once that was written too long ago. */
        String cameFrom) {

    public record UnitResponse(Long id, String label, BigDecimal quantityInBaseUnit,
                               boolean defaultOption) {}

    public static VegetableResponse from(Vegetable v) {
        List<UnitResponse> units = v.getUnits().stream()
                .filter(VegetableUnit::isActive)
                .map(u -> new UnitResponse(u.getId(), u.getLabel(),
                        u.getQuantityInBaseUnit(), u.isDefaultOption()))
                .toList();
        return new VegetableResponse(v.getId(), v.getNameEn(), v.getNameMr(), v.getNameHi(),
                v.getImageUrl(), v.getCategory().getId(), v.getCategory().getName(),
                v.getBaseUnit(), v.isActive(), v.isAvailable(), units,
                v.knownOrigin(LocalDate.now(DeliveryRules.IST)));
    }
}