package com.tazatokri.sales;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Why the owner cancels a bill, for example "typed 5 kg instead of 0.5 kg". */
public record CancelSaleRequest(@NotBlank @Size(max = 200) String reason) {
}
