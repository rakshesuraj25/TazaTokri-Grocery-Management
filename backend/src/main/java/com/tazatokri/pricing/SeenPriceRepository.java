package com.tazatokri.pricing;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

public interface SeenPriceRepository extends JpaRepository<SeenPrice, Long> {

	List<SeenPrice> findBySeenOnGreaterThanEqualOrderBySeenOnAsc(LocalDate since);

	List<SeenPrice> findByVegetableIdInAndSeenOnGreaterThanEqual(Collection<Long> vegetableIds, LocalDate since);
}
