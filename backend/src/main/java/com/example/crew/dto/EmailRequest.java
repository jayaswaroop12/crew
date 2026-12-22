package com.example.crew.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Input for asking for a new code. */
public record EmailRequest(
        @NotBlank(message = "Email is required")
        @Size(max = 254, message = "Email can have at most 254 characters")
        String email) {
}
