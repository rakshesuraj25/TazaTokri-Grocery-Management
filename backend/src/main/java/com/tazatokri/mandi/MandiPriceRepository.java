package com.tazatokri.mandi;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface MandiPriceRepository extends JpaRepository<MandiPrice, Long> {

	List<MandiPrice> findByPriceDateOrderByCommodityAscMarketAsc(LocalDate date);

	List<MandiPrice> findByPriceDateIn(Collection<LocalDate> dates);

	@Query("select max(m.priceDate) from MandiPrice m")
	Optional<LocalDate> findLatestDate();

	@Query("select distinct m.priceDate from MandiPrice m order by m.priceDate desc")
	List<LocalDate> findDates();
}
