package com.tazatokri.catalog;

import java.time.Duration;
import java.util.List;
import java.util.concurrent.atomic.AtomicLong;
import java.util.function.LongSupplier;
import java.util.function.Supplier;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/**
 * The shop's vegetable list, kept in memory for a short time: every customer asks for the same list, and it needs
 * several database questions. A new price, sale, purchase or setting throws it away at once, so nobody sees an old price
 * for longer than one page load. An order never uses this copy; it always checks the database.
 */
@Component
public class CatalogCache {

	/** Safety net, for a change that forgets to call {@link #changed()}. */
	static final Duration KEEP = Duration.ofSeconds(30);

	private record Copy(List<PublicVegetableResponse> list, long madeAt) {}

	private final LongSupplier nanos;
	private final AtomicLong version = new AtomicLong();
	private volatile Copy copy;

	@Autowired
	public CatalogCache() {
		this(System::nanoTime);
	}

	CatalogCache(LongSupplier nanos) {
		this.nanos = nanos;
	}

	public List<PublicVegetableResponse> get(Supplier<List<PublicVegetableResponse>> load) {
		Copy now = copy;
		return fresh(now) ? now.list() : reload(load);
	}

	private boolean fresh(Copy c) {
		return c != null && nanos.getAsLong() - c.madeAt() < KEEP.toNanos();
	}

	/** One at a time, so a busy minute asks the database once and not once per customer. */
	private synchronized List<PublicVegetableResponse> reload(Supplier<List<PublicVegetableResponse>> load) {
		Copy now = copy;
		if (fresh(now)) return now.list();
		long before = version.get();
		List<PublicVegetableResponse> list = List.copyOf(load.get());
		// Something changed while we were reading: use this answer once, but do not keep it.
		if (version.get() == before) copy = new Copy(list, nanos.getAsLong());
		return list;
	}

	/** Something the customer sees has changed. Inside a transaction the list is thrown away after it is saved. */
	public void changed() {
		if (!TransactionSynchronizationManager.isSynchronizationActive()) {
			clear();
			return;
		}
		TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
			@Override
			public void afterCommit() {
				clear();
			}
		});
	}

	private void clear() {
		version.incrementAndGet();
		copy = null;
	}
}
