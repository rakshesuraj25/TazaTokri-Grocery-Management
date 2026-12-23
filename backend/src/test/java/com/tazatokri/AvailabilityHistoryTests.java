package com.tazatokri;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import com.tazatokri.catalog.AvailabilityChange;
import com.tazatokri.catalog.AvailabilityChangeRepository;
import com.tazatokri.catalog.Category;
import com.tazatokri.catalog.CategoryRepository;
import com.tazatokri.catalog.UnitType;
import com.tazatokri.catalog.Vegetable;
import com.tazatokri.catalog.VegetableRepository;
import com.tazatokri.catalog.VegetableService;

/** Phase 5.1: every real on/off switch is written to the availability history, and nothing else is. */
class AvailabilityHistoryTests {

	private final VegetableRepository vegetables = mock(VegetableRepository.class);
	private final AvailabilityChangeRepository changes = mock(AvailabilityChangeRepository.class);
	private final VegetableService service = new VegetableService(vegetables, mock(CategoryRepository.class), changes);

	private Vegetable methi(boolean available) {
		Vegetable v = new Vegetable();
		v.setId(7L);
		v.setNameEn("Methi");
		v.setBaseUnit(UnitType.BUNCH);
		v.setAvailable(available);
		Category leafy = new Category();
		leafy.setId(1L);
		leafy.setName("Leafy");
		v.setCategory(leafy);
		when(vegetables.findWithDetailsById(7L)).thenReturn(Optional.of(v));
		return v;
	}

	@Test
	void switchingOffIsRecorded() {
		methi(true);
		service.setAvailable(7L, false);

		ArgumentCaptor<AvailabilityChange> saved = ArgumentCaptor.forClass(AvailabilityChange.class);
		verify(changes).save(saved.capture());
		assertFalse(saved.getValue().isAvailable());
	}

	@Test
	void pressingTheSameSwitchTwiceAddsNoRow() {
		methi(false);
		service.setAvailable(7L, false);
		verify(changes, never()).save(any());
	}

	@Test
	void hidingAnItemAlsoRecordsItAsOff() {
		Vegetable v = methi(true);
		v.setActive(true);
		service.setActive(7L, false);
		verify(changes, times(1)).save(any());
	}
}
