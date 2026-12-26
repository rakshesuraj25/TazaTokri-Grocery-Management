package com.tazatokri.pricing;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface VegetablePriceRepository extends JpaRepository<VegetablePrice, Long> {

    Optional<VegetablePrice> findFirstByVegetableIdOrderByIdDesc(Long vegetableId);

    Page<VegetablePrice> findByVegetableId(Long vegetableId, Pageable pageable);

    interface PriceSet {
        Long getVegetableId();
        BigDecimal getPrice();
        LocalDateTime getSetAt();
    }

    @Query("""
           select p.vegetable.id as vegetableId, p.pricePerUnit as price, p.createdAt as setAt
           from VegetablePrice p where p.createdAt < :to order by p.id
           """)
    List<PriceSet> allSetBefore(@Param("to") LocalDateTime to);

    // newest row per vegetable; ids only grow, so max(id) = latest
    @Query("""
           select p from VegetablePrice p join fetch p.vegetable
           where p.id in (select max(p2.id) from VegetablePrice p2 group by p2.vegetable.id)
           order by p.vegetable.nameEn
           """)
    List<VegetablePrice> findAllCurrent();

    @Query("""
           select p from VegetablePrice p join fetch p.vegetable
           where p.id in (
               select max(p2.id) from VegetablePrice p2
               where p2.vegetable.id in :vegIds
               group by p2.vegetable.id
           )
           """)
    List<VegetablePrice> findLatestForVegetables(@Param("vegIds") Collection<Long> vegIds);

    /** The price these vegetables had at a moment in the past. */
    @Query("""
           select p from VegetablePrice p join fetch p.vegetable
           where p.id in (
               select max(p2.id) from VegetablePrice p2
               where p2.vegetable.id in :vegIds and p2.createdAt < :at
               group by p2.vegetable.id
           )
           """)
    List<VegetablePrice> findPricesAt(@Param("vegIds") Collection<Long> vegIds, @Param("at") LocalDateTime at);
}