package com.example.crew.dto;

import com.example.crew.entity.Event;
import com.example.crew.entity.RsvpStatus;
import java.math.BigDecimal;
import java.time.Instant;

/**
 * An event as seen by one member.
 *
 * @param myRsvp my own answer, or null if I have not answered yet
 */
public record EventResponse(Long id, String title, String description, String venue, Instant eventDate,
        BigDecimal budget, String createdBy, Instant createdAt, RsvpCounts rsvpCounts, RsvpStatus myRsvp) {

    public static EventResponse from(Event event, RsvpCounts counts, RsvpStatus myRsvp) {
        return new EventResponse(event.getId(), event.getTitle(), event.getDescription(), event.getVenue(),
                event.getEventDate(), event.getBudget(), event.getCreatedBy().getName(), event.getCreatedAt(),
                counts, myRsvp);
    }
}
