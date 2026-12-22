package com.example.crew.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.time.Instant;

/** A code that allows choosing a new password. */
@Entity
@Table(name = "password_reset_tokens")
public class PasswordResetToken extends EmailCode {

    protected PasswordResetToken() {
    }

    public PasswordResetToken(User user, String codeHash, Instant expiresAt) {
        super(user, codeHash, expiresAt);
    }
}
