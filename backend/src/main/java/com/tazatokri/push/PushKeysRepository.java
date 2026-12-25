package com.tazatokri.push;

import java.time.LocalDateTime;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

interface PushKeysRepository extends JpaRepository<PushKeys, Long> {

	/** Two requests at once: the first one's keys stay. */
	@Modifying(clearAutomatically = true)
	@Query(value = "insert ignore into push_keys (id, public_key, private_key, created_at) "
			+ "values (1, :publicKey, :privateKey, :now)", nativeQuery = true)
	int insertIfMissing(@Param("publicKey") String publicKey, @Param("privateKey") String privateKey,
			@Param("now") LocalDateTime now);
}
