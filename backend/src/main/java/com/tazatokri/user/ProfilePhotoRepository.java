package com.tazatokri.user;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ProfilePhotoRepository extends JpaRepository<ProfilePhoto, Long> {

	@Query("select p from ProfilePhoto p join User u on u.id = p.userId where u.phone = :phone")
	Optional<ProfilePhoto> findByPhone(@Param("phone") String phone);

	/** Without loading the photo first. */
	@Modifying
	@Query("delete from ProfilePhoto p where p.userId = :userId")
	void remove(@Param("userId") Long userId);
}
