package com.tazatokri.chef;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface DishPhotoRepository extends JpaRepository<DishPhoto, String> {

	record Taken(String dish, long takenMs) {}

	/** Which dishes have an own photo, without the photos. */
	@Query("select new com.tazatokri.chef.DishPhotoRepository$Taken(p.dish, p.takenMs) from DishPhoto p")
	List<Taken> listTaken();
}
