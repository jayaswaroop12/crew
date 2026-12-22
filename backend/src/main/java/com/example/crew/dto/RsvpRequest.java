package com.example.crew.dto;

import com.example.crew.entity.RsvpStatus;
import jakarta.validation.constraints.NotNull;

/** Input for answering an event invitation. */
public record RsvpRequest(@NotNull(message = "Answer is required") RsvpStatus status) {
}
