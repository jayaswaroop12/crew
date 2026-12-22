package com.example.crew.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Input for creating an account. */
public record RegisterRequest(
        @NotBlank(message = "Name is required")
        @Size(max = 100, message = "Name can have at most 100 characters")
        String name,

        @NotBlank(message = "Email is required")
        @Email(message = "Enter a valid email address")
        @Size(max = 254, message = "Email can have at most 254 characters")
        String email,

        @NotBlank(message = "Password is required")
        @Size(min = 8, max = 72, message = "Password must have 8 to 72 characters")
        String password,

        @NotBlank(message = "Confirm your password")
        String confirmPassword) {

    /** Keeps passwords out of log files. */
    @Override
    public String toString() {
        return "RegisterRequest[passwords hidden]";
    }
}
