package com.example.crew.dto;

import com.example.crew.entity.RsvpStatus;
import java.time.Instant;

/** One future event on the user's dashboard. The answer is null if the user has not replied. */
public record UpcomingEventResponse(Long id, Long communityId, String communityName, String title, String venue,
        Instant eventDate, RsvpStatus myRsvp) {
}
