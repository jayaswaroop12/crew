package com.example.crew.dto;

import com.example.crew.entity.SplitType;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

/** Input for adding or editing an expense. */
public record ExpenseRequest(
        @NotBlank(message = "Title is required")
        @Size(max = 150, message = "Title can have at most 150 characters")
        String title,

        @NotNull(message = "Amount is required")
        @DecimalMin(value = "0.01", message = "Amount must be more than 0")
        @Digits(integer = 10, fraction = 2, message = "Amount can have at most 10 digits and 2 decimals")
        BigDecimal amount,

        @NotNull(message = "Choose who paid")
        Long paidById,

        // A day without a time, for example 2027-01-10
        @NotNull(message = "Date is required")
        LocalDate expenseDate,

        @NotNull(message = "Choose how to split")
        SplitType splitType,

        @NotEmpty(message = "Choose at least one person")
        @Size(max = 500, message = "Choose at most 500 people")
        List<@NotNull(message = "Choose at least one person") @Valid Share> shares) {

    /**
     * One person who shares the expense.
     *
     * @param value rupees for EXACT, a percentage for PERCENT, ignored for EQUAL
     */
    public record Share(
            @NotNull(message = "Choose a person")
            Long userId,

            @DecimalMin(value = "0.01", message = "Must be more than 0")
            @Digits(integer = 10, fraction = 2, message = "Can have at most 10 digits and 2 decimals")
            BigDecimal value) {
    }
}
