package com.tazatokri.retention;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface PromoOfferRepository extends JpaRepository<PromoOffer, Long> {

    Optional<PromoOffer> findByCodeIgnoreCase(String code);

    // Codes are stored upper-case (PromoOfferService.normalizeCode), so comparing the raw column keeps the
    // lookup case-insensitive for the caller while using uk_promo_offers_code: InnoDB then locks one row
    // instead of every row a full scan touches (which UPPER(code) would force).
    @Query(value = "SELECT * FROM promo_offers WHERE code = UPPER(:code) FOR UPDATE", nativeQuery = true)
    Optional<PromoOffer> findByCodeIgnoreCaseForUpdate(@Param("code") String code);

    @Query(value = "SELECT * FROM promo_offers WHERE id = :id FOR UPDATE", nativeQuery = true)
    Optional<PromoOffer> findByIdForUpdate(@Param("id") Long id);

    List<PromoOffer> findAllByOrderByCreatedAtDescIdDesc();
}
