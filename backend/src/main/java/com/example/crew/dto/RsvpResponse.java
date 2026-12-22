package com.example.crew.dto;

import com.example.crew.entity.Rsvp;
import com.example.crew.entity.RsvpStatus;
import java.time.Instant;

/** One person's answer to an event. */
public record RsvpResponse(Long userId, String name, RsvpStatus status, Instant updatedAt) {

    public static RsvpResponse from(Rsvp rsvp) {
        return new RsvpResponse(rsvp.getUser().getId(), rsvp.getUser().getName(), rsvp.getStatus(),
                rsvp.getUpdatedAt());
    }
}
