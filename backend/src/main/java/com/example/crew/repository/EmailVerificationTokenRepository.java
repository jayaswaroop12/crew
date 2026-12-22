package com.example.crew.repository;

import com.example.crew.entity.EmailVerificationToken;

/** Reads and writes the email_verification_tokens table. */
public interface EmailVerificationTokenRepository extends EmailCodeRepository<EmailVerificationToken> {
}
