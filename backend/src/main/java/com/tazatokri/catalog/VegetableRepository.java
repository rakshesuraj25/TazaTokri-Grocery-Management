package com.tazatokri.catalog;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface VegetableRepository extends JpaRepository<Vegetable, Long> {

    boolean existsByNameEnIgnoreCase(String nameEn);

    boolean existsByNameEnIgnoreCaseAndIdNot(String nameEn, Long id);

    @EntityGraph(attributePaths = {"category", "units"})
    Optional<Vegetable> findByNameEnIgnoreCase(String nameEn);

    @EntityGraph(attributePaths = {"category", "units"})
    List<Vegetable> findByActiveTrueOrderByNameEnAsc();

    /**
     * What the shop really sells: with a price or with stock. A vegetable added from the market list has neither at
     * first, so reports and warnings leave it out until the owner starts selling it.
     */
    @EntityGraph(attributePaths = {"category", "units"})
    @Query("""
            select v from Vegetable v
            where v.active = true
              and (exists (select p.id from VegetablePrice p where p.vegetable = v)
                   or (select coalesce(sum(m.quantity), 0) from StockMovement m where m.vegetable = v) > 0)
            order by v.nameEn
            """)
    List<Vegetable> findSoldHere();

    @EntityGraph(attributePaths = {"category", "units"})
    Optional<Vegetable> findWithDetailsById(Long id);

    @EntityGraph(attributePaths = {"units"})
    List<Vegetable> findWithDetailsByIdIn(Collection<Long> ids);
    
    @Query(value = "SELECT * FROM vegetables WHERE id = :id FOR UPDATE", nativeQuery = true)
    Optional<Vegetable> findByIdForUpdate(@Param("id") Long id);
}