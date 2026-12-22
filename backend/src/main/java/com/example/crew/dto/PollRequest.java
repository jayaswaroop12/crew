package com.example.crew.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;

/** Input for creating or editing a poll. */
public record PollRequest(
        @NotBlank(message = "Question is required")
        @Size(max = 200, message = "Question can have at most 200 characters")
        String question,

        @NotNull(message = "Options are required")
        @Size(min = 2, max = 10, message = "Give 2 to 10 options")
        List<@NotBlank(message = "Option is required")
                @Size(max = 100, message = "Option can have at most 100 characters") String> options,

        @NotNull(message = "Choose single or multiple choice")
        Boolean multipleChoice,

        @NotNull(message = "Choose anonymous or named")
        Boolean anonymous,

        // Must include a time zone, for example 2027-01-10T09:00:00+05:30
        @NotNull(message = "Deadline is required")
        Instant deadline) {
}
