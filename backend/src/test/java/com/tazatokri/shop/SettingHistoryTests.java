package com.tazatokri.shop;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.TestingAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import com.tazatokri.catalog.Vegetable;
import com.tazatokri.delivery.DeliveryRules;
import com.tazatokri.delivery.StoreSettingsController;
import com.tazatokri.delivery.StoreSettingsController.UpdateStoreSettingsRequest;
import com.tazatokri.user.User;
import com.tazatokri.user.UserRepository;

/** Who changed a setting, and how long the shop may say where a vegetable came from. */
class SettingHistoryTests {

	private final SettingChangeRepository changes = mock(SettingChangeRepository.class);
	private final UserRepository users = mock(UserRepository.class);
	private final List<SettingChange> saved = new ArrayList<>();
	private final SettingHistoryService history = new SettingHistoryService(changes, users,
			Clock.fixed(Instant.parse("2027-01-03T04:30:00Z"), ZoneId.of("Asia/Kolkata")));

	@AfterEach
	void nobodyIsLoggedIn() {
		SecurityContextHolder.clearContext();
	}

	private void ownerIsHere() {
		User owner = mock(User.class);
		when(owner.getId()).thenReturn(7L);
		when(owner.getFullName()).thenReturn("Sample Owner");
		when(users.findByPhone("9000000001")).thenReturn(Optional.of(owner));
		when(users.findAllById(any())).thenReturn(List.of(owner));
		SecurityContextHolder.getContext().setAuthentication(new TestingAuthenticationToken("9000000001", "x"));
		when(changes.saveAll(any())).thenAnswer(call -> {
			Iterable<SettingChange> rows = call.getArgument(0);
			rows.forEach(saved::add);
			return saved;
		});
		when(changes.findTop50ByOrderByChangedAtDescIdDesc()).thenReturn(saved);
	}

	@Test
	void anotherLastOrderTimeIsRememberedWithItsPerson() {
		ownerIsHere();
		DeliveryRules rules = new DeliveryRules(List.of("411026"), new BigDecimal("150"), new BigDecimal("30"),
				new BigDecimal("300"), "19:00");
		StoreSettingsController controller = new StoreSettingsController(rules);
		controller.setHistory(history);

		controller.updateOwnerSettings(new UpdateStoreSettingsRequest(List.of("411026"), new BigDecimal("150.00"),
				new BigDecimal("30"), new BigDecimal("300.0"), "12:00", true));

		assertThat(history.latest()).singleElement().satisfies(change -> {
			assertThat(change.by()).isEqualTo("Sample Owner");
			assertThat(change.setting()).isEqualTo("cutoffTime");
			assertThat(change.from()).isEqualTo("19:00");
			assertThat(change.to()).isEqualTo("12:00");
			assertThat(change.at().toLocalDate()).isEqualTo(LocalDate.of(2027, 1, 3));
		});
	}

	@Test
	void savingWithoutAChangeLeavesNoLine() {
		history.record(Map.of("minOrder", new BigDecimal("150")), Map.of("minOrder", new BigDecimal("150.00")));
		verify(changes, never()).saveAll(any());
	}

	@Test
	void whereItCameFromIsShownForSevenDays() {
		LocalDate written = LocalDate.of(2027, 1, 3);
		Vegetable v = new Vegetable();
		assertThat(v.knownOrigin(written)).isNull();
		v.setCameFrom("Manchar");
		v.setCameFromOn(written);
		assertThat(v.knownOrigin(written.plusDays(6))).isEqualTo("Manchar");
		assertThat(v.knownOrigin(written.plusDays(7))).isNull();
	}
}
