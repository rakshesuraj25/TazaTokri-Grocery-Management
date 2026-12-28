package com.tazatokri.purchase;

import java.math.BigDecimal;
import java.time.LocalDate;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface PurchaseItemRepository extends JpaRepository<PurchaseItem, Long> {

    interface CostSummary {
        BigDecimal getTotalCost();
        BigDecimal getTotalQty();
    }

    interface VegetableCostSummary {
        Long getVegetableId();
        BigDecimal getTotalCost();
        BigDecimal getTotalQty();
    }

    // A cancelled purchase keeps its lines, so every sum over them must leave it out.

    /** What we paid for one vegetable since a date, transport included. */
    @Query("""
           select sum(i.lineCost + i.transportShare) as totalCost,
                  sum(i.quantity) as totalQty
           from PurchaseItem i
           where i.vegetable.id = :vegId
             and i.purchase.status = com.tazatokri.purchase.PurchaseStatus.COMPLETED
             and i.purchase.purchaseDate >= :since
           """)
    CostSummary summarize(@Param("vegId") Long vegId, @Param("since") LocalDate since);

    @Query("""
           select i.vegetable.id as vegetableId,
                  sum(i.lineCost + i.transportShare) as totalCost,
                  sum(i.quantity) as totalQty
           from PurchaseItem i
           where i.vegetable.id in :vegIds
             and i.purchase.status = com.tazatokri.purchase.PurchaseStatus.COMPLETED
           group by i.vegetable.id
           """)
    java.util.List<VegetableCostSummary> summarizeForVegetables(@Param("vegIds") java.util.Collection<Long> vegIds);

    @EntityGraph(attributePaths = {"purchase", "purchase.supplier", "vegetable"})
    @Query("""
           select i from PurchaseItem i
           where i.vegetable.active = true
             and i.purchase.status = com.tazatokri.purchase.PurchaseStatus.COMPLETED
           order by i.purchase.purchaseDate desc, i.id desc
           """)
    java.util.List<PurchaseItem> findAllActiveBatchesDesc();

    /** Vegetables bought on one day. */
    @Query("""
           select distinct i.vegetable.id from PurchaseItem i
           where i.purchase.status = com.tazatokri.purchase.PurchaseStatus.COMPLETED
             and i.purchase.purchaseDate = :day
           """)
    java.util.Set<Long> findVegetableIdsBoughtOn(@Param("day") LocalDate day);

    /** Completed purchases since a date, for comparing what each supplier charged. */
    @EntityGraph(attributePaths = {"purchase", "purchase.supplier", "vegetable"})
    @Query("""
           select i from PurchaseItem i
           where i.purchase.status = com.tazatokri.purchase.PurchaseStatus.COMPLETED
             and i.purchase.purchaseDate >= :since
           order by i.purchase.purchaseDate desc, i.id desc
           """)
    java.util.List<PurchaseItem> findCompletedSince(@Param("since") LocalDate since);
}
