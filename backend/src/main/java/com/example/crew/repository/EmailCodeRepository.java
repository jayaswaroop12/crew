package com.example.crew.repository;

import com.example.crew.entity.EmailCode;
import java.time.Instant;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.NoRepositoryBean;

/** Queries that both code tables share. Spring puts the right table in place of #{#entityName}. */
@NoRepositoryBean // Spring creates only the two repositories that extend this one
public interface EmailCodeRepository<T extends EmailCode> extends JpaRepository<T, Long> {

    Optional<T> findFirstByUserIdOrderByIdDesc(Long userId);

    long countByUserIdAndCreatedAtAfter(Long userId, Instant time);

    @Modifying
    @Query("DELETE FROM #{#entityName} c WHERE c.user.id = :userId")
    void deleteAllOfUser(Long userId);

    @Modifying
    @Query("DELETE FROM #{#entityName} c WHERE c.createdAt < :time")
    int deleteCreatedBefore(Instant time);
}
