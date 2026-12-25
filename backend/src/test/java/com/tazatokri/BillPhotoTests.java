package com.tazatokri;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.junit.jupiter.api.Test;

import com.tazatokri.ai.AiAssistantController;
import com.tazatokri.ai.AiAssistantService;
import com.tazatokri.ai.AiDtos.PhotoScore;
import com.tazatokri.ai.AiDtos.PurchaseInvoiceDraftDto;
import com.tazatokri.ai.AiExtractionLog;
import com.tazatokri.ai.AiExtractionLogRepository;
import com.tazatokri.ai.AiModelException;
import com.tazatokri.ai.AiModelException.Reason;
import com.tazatokri.ai.BillPhotoReader;
import com.tazatokri.ai.GeminiProvider;
import com.tazatokri.catalog.UnitType;
import com.tazatokri.catalog.Vegetable;
import com.tazatokri.catalog.VegetableRepository;
import com.tazatokri.common.BadRequestException;
import com.tazatokri.inventory.StockMovementRepository;
import com.tazatokri.pricing.VegetablePriceRepository;
import com.tazatokri.purchase.SupplierRepository;
import com.tazatokri.user.UserRepository;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/** Customers' lists stay in the app; bill photos have their own switch and unclear lines are marked. */
class BillPhotoTests {

	private static final ObjectMapper JSON = new ObjectMapper();
	private static final byte[] PHOTO = {1, 2, 3};

	private final GeminiProvider gemini = mock(GeminiProvider.class);
	private final VegetableRepository vegetables = mock(VegetableRepository.class);

	private AiAssistantService service(boolean photosOn) {
		when(gemini.isConfigured()).thenReturn(true);
		when(gemini.getModel()).thenReturn("backup");
		when(vegetables.findByActiveTrueOrderByNameEnAsc()).thenReturn(List.of(
				veg(1, "Onion", "कांदा", UnitType.KG), veg(2, "Tomato", "टोमॅटो", UnitType.KG),
				veg(3, "Coriander Leaves", "कोथिंबीर", UnitType.BUNCH)));
		return new AiAssistantService(new BillPhotoReader(gemini, JSON, photosOn, "main"), vegetables,
				mock(SupplierRepository.class), mock(VegetablePriceRepository.class), mock(StockMovementRepository.class),
				mock(AiExtractionLogRepository.class), mock(UserRepository.class));
	}

	private static Vegetable veg(long id, String en, String mr, UnitType unit) {
		Vegetable v = new Vegetable();
		v.setId(id);
		v.setNameEn(en);
		v.setNameMr(mr);
		v.setBaseUnit(unit);
		v.setActive(true);
		return v;
	}

	private static JsonNode reply(String items) {
		return JSON.valueToTree(Map.of("candidates", List.of(Map.of("content",
				Map.of("parts", List.of(Map.of("text", "{\"items\":[" + items + "]}")))))));
	}

	@Test
	void aCustomersListNeverReachesGoogleEvenWithEverythingSwitchedOn() {
		AiAssistantService s = service(true);
		assertEquals(2, s.extractQuickSaleList("Sunita 9000000001\n2 kg onion\ntomato 500 gm", null).items().stream()
				.filter(l -> l.vegetableId() != null).count());
		s.readBillText("Onion 10 kg 20", null);
		verify(gemini, never()).generateRaw(anyString(), anyMap());
		// There is no address left that takes a photo of a customer's list.
		assertFalse(Arrays.stream(AiAssistantController.class.getMethods())
				.anyMatch(m -> m.getName().contains("QuickSale")
						&& Arrays.asList(m.getParameterTypes()).contains(org.springframework.web.multipart.MultipartFile.class)));
	}

	@Test
	void billPhotosStayOffUntilTheirOwnSwitchIsOn() {
		AiAssistantService s = service(false);
		assertFalse(s.getStatus().billPhotos());
		assertThrows(BadRequestException.class, () -> s.readBillPhoto(PHOTO, "image/jpeg", null));
		verify(gemini, never()).generateRaw(anyString(), anyMap());
	}

	@Test
	void unclearLinesAreMarkedAndMissingNumbersAreNotGuessed() {
		AiAssistantService s = service(true);
		assertTrue(s.getStatus().billPhotos());
		when(gemini.generateRaw(eq("main"), anyMap())).thenReturn(reply("""
				{"name":"कांदा","quantity":10,"unit":"KG","rate":22,"total":220,"unclear":false},
				{"name":"Tomato","quantity":5,"unit":"KG","rate":null,"total":null,"unclear":false},
				{"name":"Tomato","quantity":5,"unit":"KG","rate":30,"total":510,"unclear":false},
				{"name":"Onion","quantity":2,"unit":"OTHER","rate":900,"total":1800,"unclear":false},
				{"name":"Coriander","quantity":20,"unit":"BUNCH","rate":8,"total":160,"unclear":true}"""));

		PurchaseInvoiceDraftDto d = s.readBillPhoto(PHOTO, "image/jpeg", null);

		assertEquals(List.of(false, true, true, true, true), d.items().stream().map(l -> l.unclear()).toList());
		assertEquals(4, d.unclearItemsCount());
		assertEquals(1L, d.items().get(0).vegetableId());
		assertEquals(0, BigDecimal.ZERO.compareTo(d.items().get(1).ratePerUnit()));
	}

	@Test
	void theBackupModelReadsThePhotoWhenTheMainOneIsBusy() {
		AiAssistantService s = service(true);
		when(gemini.generateRaw(eq("main"), anyMap())).thenThrow(new AiModelException(Reason.BUSY));
		when(gemini.generateRaw(eq("backup"), any())).thenReturn(
				reply("{\"name\":\"Onion\",\"quantity\":1,\"unit\":\"KG\",\"rate\":20,\"total\":20,\"unclear\":false}"));
		assertEquals(1, s.readBillPhoto(PHOTO, "image/jpeg", null).items().size());
	}

	private static AiExtractionLog photo(String phone) {
		AiExtractionLog l = new AiExtractionLog();
		l.setId(5L);
		l.setSourceType("IMAGE");
		l.setActorPhone(phone);
		return l;
	}

	private AiAssistantService withLogs(AiExtractionLogRepository logs) {
		return new AiAssistantService(new BillPhotoReader(gemini, JSON, true, "main"), vegetables,
				mock(SupplierRepository.class), mock(VegetablePriceRepository.class), mock(StockMovementRepository.class),
				logs, mock(UserRepository.class));
	}

	@Test
	void aSavedBillCountsOnceTowardsThePhotoScore() {
		AiExtractionLogRepository logs = mock(AiExtractionLogRepository.class);
		AiExtractionLog log = photo("9000000009");
		when(logs.findById(5L)).thenReturn(Optional.of(log));
		AiAssistantService s = withLogs(logs);
		s.photoChecked(5L, 10, 9, "9000000009");
		s.photoChecked(5L, 10, 0, "9000000009"); // a second try changes nothing
		assertEquals(10, log.getLinesChecked());
		assertEquals(9, log.getLinesRight());
		when(logs.findTop20BySourceTypeAndLinesCheckedNotNullOrderByIdDesc("IMAGE")).thenReturn(List.of(log));
		assertEquals(new PhotoScore(1, 10, 9), s.getStatus().photoScore());
	}

	@Test
	void theScoreRefusesOtherPeoplesPhotosAndImpossibleCounts() {
		AiExtractionLogRepository logs = mock(AiExtractionLogRepository.class);
		when(logs.findById(5L)).thenReturn(Optional.of(photo("9000000009")));
		AiAssistantService s = withLogs(logs);
		assertThrows(BadRequestException.class, () -> s.photoChecked(5L, 10, 9, "9000000001"));
		assertThrows(BadRequestException.class, () -> s.photoChecked(5L, 10, 11, "9000000009"));
		assertThrows(BadRequestException.class, () -> s.photoChecked(5L, 0, 0, "9000000009"));
		assertThrows(BadRequestException.class, () -> s.photoChecked(6L, 10, 9, "9000000009"));
	}
}
