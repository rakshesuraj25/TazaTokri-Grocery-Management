package com.tazatokri.inventory;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface StockCountRepository extends JpaRepository<StockCount, Long> {

	/** Oldest first, so a later count of the same vegetable wins in a map. */
	List<StockCount> findByCountedOnGreaterThanEqualOrderByIdAsc(LocalDate from);

	List<StockCount> findByStatusOrderByIdAsc(StockCount.Status status);

	/** Counting again before the owner decided makes the earlier count of that vegetable useless. */
	@Modifying
	@Query("""
			update StockCount c set c.status = com.tazatokri.inventory.StockCount.Status.REPLACED
			where c.vegetableId = :vegetableId and c.status = com.tazatokri.inventory.StockCount.Status.WAITING
			""")
	int replaceWaiting(@Param("vegetableId") Long vegetableId);

	/** Returns 1 only for the first decision, so two taps cannot change the stock twice. */
	@Modifying
	@Query("""
			update StockCount c set c.status = :status, c.decidedBy = :userId, c.decidedAt = :at
			where c.id = :id and c.status = com.tazatokri.inventory.StockCount.Status.WAITING
			""")
	int decide(@Param("id") Long id, @Param("status") StockCount.Status status, @Param("userId") Long userId,
			@Param("at") LocalDateTime at);
}
