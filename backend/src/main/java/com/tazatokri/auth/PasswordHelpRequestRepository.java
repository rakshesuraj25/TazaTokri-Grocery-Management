package com.tazatokri.auth;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface PasswordHelpRequestRepository extends JpaRepository<PasswordHelpRequest, Long> {

	List<PasswordHelpRequest> findByClosedAtIsNullAndRequestedAtAfterOrderByRequestedAtAsc(LocalDateTime after);

	/** The open request for a forgotten password. */
	Optional<PasswordHelpRequest> findFirstByUserIdAndNewPhoneIsNullAndClosedAtIsNullOrderByIdDesc(Long userId);

	/** The open request for a new phone number. */
	Optional<PasswordHelpRequest> findFirstByUserIdAndNewPhoneIsNotNullAndClosedAtIsNullOrderByIdDesc(Long userId);

	/** Counts a try before the code is compared, so tries made at the same moment cannot pass the limit. */
	@Modifying
	@Query("update PasswordHelpRequest r set r.attempts = r.attempts + 1 "
			+ "where r.id = :id and r.closedAt is null and r.attempts < :max")
	int countAttempt(@Param("id") Long id, @Param("max") int max);

	/** Returns 0 when the request was closed already, so one code works only once. */
	@Modifying
	@Query("update PasswordHelpRequest r set r.closedAt = :now, r.outcome = :outcome, r.codeDigest = null, "
			+ "r.newPhone = null "
			+ "where r.id = :id and r.closedAt is null")
	int close(@Param("id") Long id, @Param("now") LocalDateTime now,
			@Param("outcome") PasswordHelpRequest.Outcome outcome);
}
