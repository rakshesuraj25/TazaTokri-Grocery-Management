package com.tazatokri.chef;

import java.time.LocalDateTime;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

public interface ChefRecipeRepository extends JpaRepository<ChefRecipe, Long> {

	Optional<ChefRecipe> findByWish(String wish);

	long countByMadeAtGreaterThanEqual(LocalDateTime since);
}
