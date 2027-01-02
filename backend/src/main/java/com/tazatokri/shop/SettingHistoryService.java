package com.tazatokri.shop;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Collectors;

import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

import com.tazatokri.user.User;
import com.tazatokri.user.UserRepository;

/** Remembers who changed a setting of the shop, so that a surprise such as another last order time can be explained. */
@Service
public class SettingHistoryService {

	/** {@code by} is empty when the person is not known any more. */
	public record Change(LocalDateTime at, String by, String setting, String from, String to) {}

	private final SettingChangeRepository changes;
	private final UserRepository users;
	private final Clock clock;

	public SettingHistoryService(SettingChangeRepository changes, UserRepository users, Clock clock) {
		this.changes = changes;
		this.users = users;
		this.clock = clock;
	}

	/** Compares two lists of settings, and keeps a line for each one that is different now. */
	public void record(Map<String, Object> before, Map<String, Object> after) {
		LocalDateTime now = LocalDateTime.now(clock);
		List<SettingChange> lines = new ArrayList<>();
		after.forEach((setting, value) -> {
			String from = text(before.get(setting));
			String to = text(value);
			if (!from.equals(to)) lines.add(new SettingChange(now, null, setting, from, to));
		});
		if (lines.isEmpty()) return;
		Long who = whoIsHere();
		changes.saveAll(lines.stream()
				.map(l -> new SettingChange(now, who, l.getSetting(), l.getOldValue(), l.getNewValue()))
				.toList());
	}

	public List<Change> latest() {
		List<SettingChange> rows = changes.findTop50ByOrderByChangedAtDescIdDesc();
		Map<Long, String> names = users
				.findAllById(rows.stream().map(SettingChange::getChangedBy).filter(Objects::nonNull).distinct().toList())
				.stream()
				.collect(Collectors.toMap(User::getId, u -> u.getFullName() == null ? "" : u.getFullName()));
		return rows.stream()
				.map(r -> new Change(r.getChangedAt(), r.getChangedBy() == null ? "" : names.getOrDefault(r.getChangedBy(), ""),
						r.getSetting(), r.getOldValue(), r.getNewValue()))
				.toList();
	}

	private Long whoIsHere() {
		Authentication person = SecurityContextHolder.getContext().getAuthentication();
		return person == null ? null : users.findByPhone(person.getName()).map(User::getId).orElse(null);
	}

	/** 30, 30.00 and 30.000 are the same amount. */
	private static String text(Object value) {
		if (value == null) return "";
		String text = value instanceof BigDecimal number ? number.stripTrailingZeros().toPlainString() : value.toString();
		return text.length() > 60 ? text.substring(0, 60) : text;
	}
}
