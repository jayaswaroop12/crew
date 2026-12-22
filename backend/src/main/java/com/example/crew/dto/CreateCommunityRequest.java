package com.example.crew.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Input for creating a community. The description is optional. */
public record CreateCommunityRequest(
        @NotBlank(message = "Name is required")
        @Size(max = 100, message = "Name can have at most 100 characters")
        String name,

        @Size(max = 1000, message = "Description can have at most 1000 characters")
        String description) {
}
