package com.tazatokri.catalog;

import java.math.BigDecimal;
import java.util.List;

public record PublicVegetableResponse(Long id, String nameEn, String nameMr, String nameHi,
        String imageUrl, String category, UnitType baseUnit, BigDecimal pricePerUnit,
        boolean inStock, BigDecimal availableStock, boolean arrivedToday, BigDecimal priceBefore, List<Option> options,
        /** The village or farmer it came from, when the shop wrote that in the last days. */
        String cameFrom) {

    public PublicVegetableResponse(Long id, String nameEn, String nameMr, String nameHi,
            String imageUrl, String category, UnitType baseUnit, BigDecimal pricePerUnit,
            boolean inStock, List<Option> options) {
        this(id, nameEn, nameMr, nameHi, imageUrl, category, baseUnit, pricePerUnit,
                inStock, inStock ? BigDecimal.ONE : BigDecimal.ZERO, false, null, options, null);
    }

    public record Option(Long unitId, String label, BigDecimal quantityInBaseUnit,
                         BigDecimal price, boolean defaultOption) {}
}