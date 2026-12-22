package com.example.crew.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;

/** Input for marking a payment as received. */
public record SettlementRequest(
        @NotNull(message = "Choose who paid")
        Long fromUserId,

        @NotNull(message = "Choose who received the money")
        Long toUserId,

        @NotNull(message = "Amount is required")
        @DecimalMin(value = "0.01", message = "Amount must be more than 0")
        @Digits(integer = 10, fraction = 2, message = "Amount can have at most 10 digits and 2 decimals")
        BigDecimal amount) {
}
