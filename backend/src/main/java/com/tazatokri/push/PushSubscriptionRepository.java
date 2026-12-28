package com.tazatokri.push;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.tazatokri.user.Role;

public interface PushSubscriptionRepository extends JpaRepository<PushSubscription, Long> {

	Optional<PushSubscription> findByEndpointHash(String endpointHash);

	List<PushSubscription> findByUserIdOrderByIdDesc(Long userId);

	/** Only people who still work here: a removed staff member gets no more alerts. */
	@Query("select s from PushSubscription s where s.forShop = true and s.userId in "
			+ "(select u.id from User u join u.roles r where u.active = true and r in :roles)")
	List<PushSubscription> findForShop(@Param("roles") Collection<Role> roles);

	/** The own alerts of one person: a customer's orders, a rider's deliveries. */
	@Query("select s from PushSubscription s where s.forShop = false and s.userId = :userId")
	List<PushSubscription> findForCustomer(@Param("userId") Long userId);

	@Modifying
	@Query("delete from PushSubscription s where s.endpointHash = :hash and s.userId = :userId")
	int deleteMine(@Param("hash") String hash, @Param("userId") Long userId);

	@Modifying
	@Query("delete from PushSubscription s where s.userId = :userId")
	int deleteAllOf(@Param("userId") Long userId);
}
