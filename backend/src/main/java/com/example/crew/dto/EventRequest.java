package com.example.crew.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;

/** Input for creating or editing an event. Description and budget are optional. */
public record EventRequest(
        @NotBlank(message = "Title is required")
        @Size(max = 150, message = "Title can have at most 150 characters")
        String title,

        @Size(max = 2000, message = "Description can have at most 2000 characters")
        String description,

        @NotBlank(message = "Venue is required")
        @Size(max = 200, message = "Venue can have at most 200 characters")
        String venue,

        // Must include a time zone, for example 2027-01-10T09:00:00+05:30
        @NotNull(message = "Date and time are required")
        Instant eventDate,

        @DecimalMin(value = "0", message = "Budget cannot be negative")
        @Digits(integer = 10, fraction = 2, message = "Budget can have at most 10 digits and 2 decimals")
        BigDecimal budget) {
}
