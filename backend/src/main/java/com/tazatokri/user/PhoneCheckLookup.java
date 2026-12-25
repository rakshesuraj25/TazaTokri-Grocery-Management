package com.tazatokri.user;

import java.util.Collection;
import java.util.HashSet;
import java.util.Set;

import org.springframework.stereotype.Component;

/** Tells other parts of the app whose phone number the shop has checked. */
@Component
public class PhoneCheckLookup {

	private final UserRepository users;

	public PhoneCheckLookup(UserRepository users) {
		this.users = users;
	}

	public Set<Long> checkedAmong(Collection<Long> userIds) {
		return userIds.isEmpty() ? Set.of() : new HashSet<>(users.findIdsWithCheckedPhone(new HashSet<>(userIds)));
	}
}
