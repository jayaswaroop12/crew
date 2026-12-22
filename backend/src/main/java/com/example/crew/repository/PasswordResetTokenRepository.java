package com.example.crew.repository;

import com.example.crew.entity.PasswordResetToken;

/** Reads and writes the password_reset_tokens table. */
public interface PasswordResetTokenRepository extends EmailCodeRepository<PasswordResetToken> {
}
