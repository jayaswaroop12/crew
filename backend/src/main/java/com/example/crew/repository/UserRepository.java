package com.example.crew.repository;

import com.example.crew.entity.User;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

/** Reads and writes the users table. Emails must be passed in small letters. */
public interface UserRepository extends JpaRepository<User, Long> {

    // Spring reads the method name and writes the SQL: ... WHERE email = ?
    Optional<User> findByEmail(String email);

    boolean existsByEmail(String email);
}
