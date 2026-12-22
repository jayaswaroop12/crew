package com.example.crew.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** Input for choosing a new password with a code. */
public record ResetPasswordRequest(
        @NotBlank(message = "Email is required")
        @Size(max = 254, message = "Email can have at most 254 characters")
        String email,

        @NotNull(message = "Code is required")
        @Pattern(regexp = "[0-9]{6}", message = "Enter the 6 digits of the code")
        String code,

        @NotBlank(message = "Password is required")
        @Size(min = 8, max = 72, message = "Password must have 8 to 72 characters")
        String password,

        @NotBlank(message = "Confirm your password")
        String confirmPassword) {

    /** Keeps passwords out of log files. */
    @Override
    public String toString() {
        return "ResetPasswordRequest[passwords hidden]";
    }
}
