package com.tazatokri.delivery;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.springframework.security.access.prepost.PreAuthorize;

import com.tazatokri.common.BadRequestException;
import com.tazatokri.delivery.DeliveryHoursService.Hours;
import com.tazatokri.delivery.DeliveryHoursService.Promise;

/** Which round an order comes with. The website works out the same in deliveryDay.ts. */
class DeliveryHoursTests {

	private static final LocalDate TUESDAY = LocalDate.of(2026, 12, 29);

	private final DeliveryHoursRepository repository = mock(DeliveryHoursRepository.class);

	private DeliveryHoursService service(String lastOrder) {
		DeliveryRules rules = new DeliveryRules(List.of("411026"), new BigDecimal("150"), new BigDecimal("30"),
				new BigDecimal("300"), lastOrder);
		return new DeliveryHoursService(repository, rules, Clock.systemUTC());
	}

	private void saved(Hours hours) {
		when(repository.findById(1L)).thenReturn(Optional.of(new DeliveryHours(hours, at(9, 0))));
	}

	private static LocalDateTime at(int hour, int minute) {
		return TUESDAY.atTime(hour, minute);
	}

	@Test
	void anOrderComesWithTheNextRound() {
		var service = service("16:00");
		Promise thisMorning = new Promise(TUESDAY, "08:00", "11:00");
		Promise thisEvening = new Promise(TUESDAY, "17:00", "20:00");
		Promise tomorrow = new Promise(TUESDAY.plusDays(1), "08:00", "11:00");
		assertThat(service.promiseFor(at(0, 30))).isEqualTo(thisMorning);
		assertThat(service.promiseFor(at(5, 59))).isEqualTo(thisMorning);
		assertThat(service.promiseFor(at(6, 0))).isEqualTo(thisEvening);
		assertThat(service.promiseFor(at(15, 59))).isEqualTo(thisEvening);
		assertThat(service.promiseFor(at(16, 0))).isEqualTo(tomorrow);
		assertThat(service.promiseFor(at(23, 50))).isEqualTo(tomorrow);
	}

	@Test
	void aRoundThatIsOverIsNeverPromised() {
		Promise tomorrow = new Promise(TUESDAY.plusDays(1), "08:00", "11:00");
		assertThat(service("23:00").promiseFor(at(20, 0))).isEqualTo(tomorrow);
		assertThat(service("00:00").promiseFor(at(10, 0))).isEqualTo(tomorrow);
	}

	@Test
	void anEarlyMorningRoundDoesNotReachIntoTheEveningBefore() {
		saved(new Hours(true, "01:00", "03:00", "17:00", "20:00"));
		assertThat(service("16:00").promiseFor(at(23, 30))).isEqualTo(new Promise(TUESDAY.plusDays(1), "01:00", "03:00"));
		assertThat(service("16:00").promiseFor(at(0, 10))).isEqualTo(new Promise(TUESDAY, "17:00", "20:00"));
	}

	@Test
	void switchedOffOnlyTheDayIsPromised() {
		saved(new Hours(false, "08:00", "11:00", "17:00", "20:00"));
		assertThat(service("16:00").promiseFor(at(10, 0))).isEqualTo(new Promise(TUESDAY, null, null));
		assertThat(service("16:00").promiseFor(at(17, 0))).isEqualTo(new Promise(TUESDAY.plusDays(1), null, null));
	}

	@Test
	void newHoursCountAtOnceAndAreReadFromTheDatabaseOnlyOnce() {
		var service = service("16:00");
		service.promiseFor(at(10, 0));
		service.promiseFor(at(11, 0));
		verify(repository, times(1)).findById(1L);
		service.save(new Hours(true, "07:30", "10:00", "18:00", "21:00"));
		verify(repository).save(any());
		assertThat(service.promiseFor(at(10, 0))).isEqualTo(new Promise(TUESDAY, "18:00", "21:00"));
	}

	@Test
	void hoursThatMakeNoSenseAreRefused() {
		var service = service("16:00");
		for (Hours bad : List.of(new Hours(true, "11:00", "08:00", "17:00", "20:00"),
				new Hours(true, "08:00", "18:00", "17:00", "20:00"), new Hours(true, "08:00", "11:00", "20:00", "17:00"),
				new Hours(true, "8", "11:00", "17:00", "20:00"), new Hours(true, null, "11:00", "17:00", "20:00"),
				new Hours(true, "08:00", "11:00", "17:00", "24:00"))) {
			assertThatThrownBy(() -> service.save(bad)).isInstanceOf(BadRequestException.class);
		}
		assertThatThrownBy(() -> service.save(null)).isInstanceOf(BadRequestException.class);
		verify(repository, never()).save(any());
	}

	@Test
	void onlyTheOwnerMayChangeThem() throws Exception {
		assertThat(StoreSettingsController.class.getMethod("updateDeliveryHours", Hours.class)
				.getAnnotation(PreAuthorize.class).value()).isEqualTo("hasRole('OWNER')");
	}
}
