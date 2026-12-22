package com.example.crew.repository;

import com.example.crew.entity.User;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

/** Reads and writes the users table. Emails must be passed in small letters. */
public interface UserRepository extends JpaRepository<User, Long> {

    // Spring reads the method name and writes the SQL: ... WHERE email = ?
    Optional<User> findByEmail(String email);

    boolean existsByEmail(String email);

    /** Locks the user until the transaction ends, so that wrong codes are counted one after the other. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT u FROM User u WHERE u.email = :email")
    Optional<User> findAndLock(String email);
}
