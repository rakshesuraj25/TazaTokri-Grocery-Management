package com.tazatokri.ai;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import com.tazatokri.catalog.UnitType;

public final class AiDtos {

	private AiDtos() {
	}

	/** Whether bill photos may be read now, how large one may be, and how well the last ones were read. */
	public record AiStatusResponse(boolean billPhotos, long maxUploadBytes, PhotoScore photoScore) {
	}

	/** Lines on the last checked bills, and how many of them the photo reader had right. */
	public record PhotoScore(int bills, int lines, int right) {
	}

	public record PhotoCheckedRequest(int lines, int right) {
	}

	public record RawTextExtractRequest(String rawText) {
	}

	/** {@code readId} is set for a photo, so the app can say later how many lines were right. */
	public record PurchaseInvoiceDraftDto(
			Long readId,
			String supplierName,
			Long matchedSupplierId,
			LocalDate invoiceDate,
			String invoiceNumber,
			BigDecimal transportCost,
			BigDecimal invoiceGrandTotal,
			BigDecimal calculatedItemsTotal,
			BigDecimal calculatedGrandTotal,
			boolean totalMismatch,
			String totalMismatchWarning,
			int unmatchedItemsCount,
			int unclearItemsCount,
			String extractionSource,
			List<String> warnings,
			List<PurchaseInvoiceDraftLineDto> items) {
	}

	public record PurchaseInvoiceDraftLineDto(
			String rawItemName,
			Long vegetableId,
			String matchedVegetableName,
			UnitType baseUnit,
			BigDecimal quantity,
			String rawUnit,
			BigDecimal ratePerUnit,
			BigDecimal extractedLineTotal,
			BigDecimal calculatedLineTotal,
			boolean lineTotalMismatch,
			boolean matched,
			String confidence,
			String note,
			/** true when a person must check this line against the bill before it is used */
			boolean unclear) {
	}

	public record QuickSaleDraftDto(
			String extractionSource,
			int totalExtractedCount,
			int matchedCount,
			int unmatchedCount,
			BigDecimal estimatedSubtotal,
			List<String> warnings,
			List<QuickSaleDraftLineDto> items) {
	}

	public record QuickSaleDraftLineDto(
			String rawLineText,
			String rawItemName,
			Long vegetableId,
			String matchedVegetableName,
			String matchedNameMr,
			String matchedNameHi,
			UnitType baseUnit,
			BigDecimal quantity,
			String rawUnit,
			BigDecimal currentUnitPrice,
			BigDecimal estimatedLineTotal,
			BigDecimal availableStock,
			boolean stockSufficient,
			boolean matched,
			String confidence,
			String warning) {
	}
}
