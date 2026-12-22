package com.example.crew.dto;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import java.util.Set;

/** The options a person chooses. A Set ignores an option that is sent twice. */
public record VoteRequest(
        @NotEmpty(message = "Choose an option")
        Set<@NotNull(message = "Choose an option") Long> optionIds) {
}
