package com.example.crew.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.time.Instant;

/** A code that proves an email address. */
@Entity
@Table(name = "email_verification_tokens")
public class EmailVerificationToken extends EmailCode {

    protected EmailVerificationToken() {
    }

    public EmailVerificationToken(User user, String codeHash, Instant expiresAt) {
        super(user, codeHash, expiresAt);
    }
}
