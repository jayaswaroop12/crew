package com.example.crew.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Input for logging in. */
public record LoginRequest(
        @NotBlank(message = "Email is required")
        @Size(max = 254, message = "Email can have at most 254 characters")
        String email,

        @NotBlank(message = "Password is required")
        @Size(max = 72, message = "Password can have at most 72 characters")
        String password) {

    /** Keeps the password out of log files. */
    @Override
    public String toString() {
        return "LoginRequest[password hidden]";
    }
}
