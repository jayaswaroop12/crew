package com.example.crew.repository;

import com.example.crew.entity.PasswordResetToken;
import java.time.Instant;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

/** Reads and writes the password_reset_tokens table. */
public interface PasswordResetTokenRepository extends JpaRepository<PasswordResetToken, Long> {

    Optional<PasswordResetToken> findFirstByUserIdOrderByIdDesc(Long userId);

    long countByUserIdAndCreatedAtAfter(Long userId, Instant time);

    @Modifying
    @Query("DELETE FROM PasswordResetToken c WHERE c.user.id = :userId")
    void deleteAllOfUser(Long userId);

    @Modifying
    @Query("DELETE FROM PasswordResetToken c WHERE c.createdAt < :time")
    int deleteCreatedBefore(Instant time);
}
