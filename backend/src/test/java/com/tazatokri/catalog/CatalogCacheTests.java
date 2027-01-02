package com.tazatokri.catalog;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.math.BigDecimal;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
import java.util.function.Supplier;

import org.junit.jupiter.api.Test;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

class CatalogCacheTests {

	private final AtomicLong now = new AtomicLong();
	private final AtomicInteger loads = new AtomicInteger();
	private final CatalogCache cache = new CatalogCache(now::get);
	private final Supplier<List<PublicVegetableResponse>> load = () -> List.of(priced(loads.incrementAndGet()));

	private static PublicVegetableResponse priced(int price) {
		return new PublicVegetableResponse(1L, "Tomato", null, null, null, "Everyday", UnitType.KG,
				BigDecimal.valueOf(price), true, BigDecimal.TEN, false, null, List.of(), null);
	}

	private int priceShown() {
		return cache.get(load).get(0).pricePerUnit().intValue();
	}

	@Test
	void asksTheDatabaseOnceForManyCustomers() {
		for (int i = 0; i < 50; i++) assertEquals(1, priceShown());
		now.addAndGet(CatalogCache.KEEP.toNanos() - 1);
		assertEquals(1, priceShown());
		now.incrementAndGet();
		assertEquals(2, priceShown(), "after the time is over it is read again");
	}

	@Test
	void aChangeIsSeenAtOnce() {
		priceShown();
		cache.changed();
		assertEquals(2, priceShown());
	}

	@Test
	void insideATransactionItWaitsUntilTheChangeIsSaved() {
		priceShown();
		TransactionSynchronizationManager.initSynchronization();
		try {
			cache.changed();
			assertEquals(1, priceShown(), "not saved yet, so customers still see the old list");
			TransactionSynchronizationManager.getSynchronizations().forEach(TransactionSynchronization::afterCommit);
			assertEquals(2, priceShown());
		} finally {
			TransactionSynchronizationManager.clearSynchronization();
		}
	}

	@Test
	void anAnswerThatWasOldBeforeItArrivedIsNotKept() {
		cache.get(() -> {
			List<PublicVegetableResponse> old = load.get();
			cache.changed(); // the owner saves a new price while the list is being read
			return old;
		});
		assertEquals(2, priceShown());
	}
}
