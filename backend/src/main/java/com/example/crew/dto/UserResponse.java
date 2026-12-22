package com.example.crew.dto;

import com.example.crew.entity.User;
import java.time.Instant;

/** User details that are safe to send. It has no password hash on purpose. */
public record UserResponse(Long id, String name, String email, boolean emailVerified, Instant createdAt) {

    public static UserResponse from(User user) {
        return new UserResponse(user.getId(), user.getName(), user.getEmail(), user.isEmailVerified(),
                user.getCreatedAt());
    }
}
