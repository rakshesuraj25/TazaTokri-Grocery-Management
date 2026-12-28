package com.tazatokri.inventory;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface StockMovementRepository extends JpaRepository<StockMovement, Long> {

	@Query("select coalesce(sum(m.quantity), 0) from StockMovement m where m.vegetable.id = :vegId")
	BigDecimal currentStock(@Param("vegId") Long vegId);

	@EntityGraph(attributePaths = "vegetable")
	List<StockMovement> findTop3ByOrderByIdDesc();

	Page<StockMovement> findByVegetableId(Long vegetableId, Pageable pageable);

	@EntityGraph(attributePaths = "vegetable")
	@Query("""
			select m from StockMovement m
			where m.type = com.tazatokri.inventory.MovementType.WASTAGE
			  and m.createdAt >= :from and m.createdAt < :to
			order by m.createdAt desc, m.id desc
			""")
	List<StockMovement> findWastageMovementsBetween(@Param("from") LocalDateTime from, @Param("to") LocalDateTime to);

	interface VegetableQty {
		Long getVegetableId();

		String getName();

		BigDecimal getQty();
	}

	@Query("""
			select m.vegetable.id as vegetableId, m.vegetable.nameEn as name,
			       sum(m.quantity) as qty
			from StockMovement m
			where m.type = com.tazatokri.inventory.MovementType.WASTAGE
			  and m.createdAt >= :from and m.createdAt < :to
			group by m.vegetable.id, m.vegetable.nameEn
			order by m.vegetable.nameEn
			""")
	List<VegetableQty> wastageBetween(@Param("from") LocalDateTime from, @Param("to") LocalDateTime to);

	@Query("""
			select m.vegetable.id as vegetableId, m.vegetable.nameEn as name,
			       sum(m.quantity) as qty
			from StockMovement m
			where m.vegetable.active = true
			group by m.vegetable.id, m.vegetable.nameEn
			order by m.vegetable.nameEn
			""")
	List<VegetableQty> stockOfActiveVegetables();

	@Query("""
			select m.vegetable.id as vegetableId, m.vegetable.nameEn as name,
			       sum(m.quantity) as qty
			from StockMovement m
			where m.vegetable.id in :ids
			group by m.vegetable.id, m.vegetable.nameEn
			""")
	List<VegetableQty> stockForVegetables(@Param("ids") java.util.Collection<Long> ids);

	@Query("""
			select m.vegetable.id as vegetableId, m.vegetable.nameEn as name,
			       sum(m.quantity) as qty
			from StockMovement m
			where m.vegetable.id in :ids and m.createdAt < :before
			group by m.vegetable.id, m.vegetable.nameEn
			""")
	List<VegetableQty> stockForVegetablesBefore(@Param("ids") java.util.Collection<Long> ids,
			@Param("before") LocalDateTime before);

	interface BoughtAndWasted {
		Long getVegetableId();

		BigDecimal getBought();

		long getPurchases();

		BigDecimal getWasted();
	}

	/** A purchase that was cancelled later was never really bought, so it is left out. */
	@Query("""
			select m.vegetable.id as vegetableId,
			       sum(case when m.type = com.tazatokri.inventory.MovementType.PURCHASE then m.quantity end) as bought,
			       count(case when m.type = com.tazatokri.inventory.MovementType.PURCHASE then 1 end) as purchases,
			       sum(case when m.type = com.tazatokri.inventory.MovementType.WASTAGE then m.quantity end) as wasted
			from StockMovement m
			where m.createdAt >= :from and m.type in (com.tazatokri.inventory.MovementType.PURCHASE,
			      com.tazatokri.inventory.MovementType.WASTAGE)
			  and not exists (select p.id from Purchase p
			      where m.type = com.tazatokri.inventory.MovementType.PURCHASE and m.referenceType = 'PURCHASE'
			        and p.id = m.referenceId and p.status = com.tazatokri.purchase.PurchaseStatus.CANCELLED)
			group by m.vegetable.id
			""")
	List<BoughtAndWasted> boughtAndWastedSince(@Param("from") LocalDateTime from);

	interface VegetableTypeQty {
		Long getVegetableId();

		MovementType getType();

		BigDecimal getQty();
	}

	@Query("""
			select m.vegetable.id as vegetableId, m.type as type,
			       sum(m.quantity) as qty
			from StockMovement m
			where m.vegetable.id in :ids and m.createdAt >= :from and m.createdAt < :to
			group by m.vegetable.id, m.type
			""")
	List<VegetableTypeQty> movementsForVegetablesBetween(@Param("ids") java.util.Collection<Long> ids,
			@Param("from") LocalDateTime from,
			@Param("to") LocalDateTime to);
}