package com.tazatokri.catalog;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record VegetableUpdateRequest(
        @NotBlank(message = "English name is required") @Size(max = 100) String nameEn,
        @Size(max = 100) String nameMr,
        @Size(max = 100) String nameHi,
        @Size(max = 500) String imageUrl,
        @NotNull(message = "Category is required") Long categoryId,
        /** Where it came from. Left out: stays as it is. Empty: nobody knows. */
        @Size(max = 60) String cameFrom) {

    /** Without a word about where it came from. */
    public VegetableUpdateRequest(String nameEn, String nameMr, String nameHi, String imageUrl, Long categoryId) {
        this(nameEn, nameMr, nameHi, imageUrl, categoryId, null);
    }
}
