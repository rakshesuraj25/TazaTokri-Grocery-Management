package com.tazatokri.basket;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SavedBasketRepository extends JpaRepository<SavedBasket, Long> {

    @EntityGraph(attributePaths = {"items", "items.vegetable"})
    List<SavedBasket> findByCustomerIdOrderByUpdatedAtDescIdDesc(Long customerId);

    @EntityGraph(attributePaths = {"items", "items.vegetable"})
    Optional<SavedBasket> findWithDetailsByIdAndCustomerId(Long id, Long customerId);
}
