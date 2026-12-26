package com.tazatokri.user;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface UserRepository extends JpaRepository<User, Long> {

    interface AuthValidityProjection {
        boolean isActive();
        String getPhone();
    }

    /** One row per role of an active user; used by the JWT filter so roles always come from the database. */
    interface AuthRow {
        String getPhone();
        String getPasswordHash();
        Role getRole();
    }

    @Query("select u.phone as phone, u.passwordHash as passwordHash, r as role "
            + "from User u join u.roles r where u.id = :id and u.active = true")
    java.util.List<AuthRow> findAuthRowsById(@Param("id") Long id);

    @Query("select u.active as active, u.phone as phone from User u where u.id = :id")
    Optional<AuthValidityProjection> findAuthValidityById(@Param("id") Long id);

    @Query("select u.active as active, u.phone as phone from User u where u.phone = :phone")
    Optional<AuthValidityProjection> findAuthValidityByPhone(@Param("phone") String phone);

    Optional<User> findByPhone(String phone);

    boolean existsByPhone(String phone);

    boolean existsByEmailIgnoreCase(String email);

    @Query("select count(u) from User u where :role member of u.roles and u.active = true")
    long countActiveByRole(@Param("role") Role role);
    
    @org.springframework.data.jpa.repository.Query(
            "select count(u) > 0 from User u where :role member of u.roles")
        boolean existsByRole(@org.springframework.data.repository.query.Param("role") Role role);
    
    @Query("select u from User u where :role member of u.roles and u.active = true order by u.fullName")
    List<User> findActiveByRole(@Param("role") Role role);

    @Query("select u from User u where :role member of u.roles order by u.active desc, u.fullName asc")
    List<User> findByRole(@Param("role") Role role);

    /** People with one of these roles, those who may log in first. A deleted account has no phone number any more. */
    @Query("select u from User u where exists (select r from User w join w.roles r where w = u and r in :roles) "
            + "and u.phone not like 'DEL%' order by u.active desc, u.fullName asc")
    List<User> findTeam(@Param("roles") java.util.Collection<Role> roles);

    @Query(value = "SELECT * FROM users WHERE id = :id FOR UPDATE", nativeQuery = true)
    Optional<User> findByIdForUpdate(@Param("id") Long id);

    /** Which of these people have a number the shop has checked. */
    @Query("select u.id from User u where u.id in :ids and u.phoneCheckedAt is not null")
    List<Long> findIdsWithCheckedPhone(@Param("ids") java.util.Collection<Long> ids);
}
