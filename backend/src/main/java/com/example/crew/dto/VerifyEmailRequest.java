package com.example.crew.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** Input for proving an email address with a code. */
public record VerifyEmailRequest(
        @NotBlank(message = "Email is required")
        @Size(max = 254, message = "Email can have at most 254 characters")
        String email,

        @NotNull(message = "Code is required")
        @Pattern(regexp = "[0-9]{6}", message = "Enter the 6 digits of the code")
        String code) {
}
