package com.example.crew.service;

import com.example.crew.dto.EventResponse;
import com.example.crew.dto.RsvpResponse;
import com.example.crew.entity.CommunityMember;
import com.example.crew.entity.Event;
import com.example.crew.entity.Rsvp;
import com.example.crew.entity.RsvpStatus;
import com.example.crew.exception.ConflictException;
import com.example.crew.repository.RsvpRepository;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Saves and lists answers to events. */
@Service
public class RsvpService {

    private final RsvpRepository rsvps;
    private final EventService eventService;
    private final CommunityAccessService access;
    private final ActivityService activity;

    public RsvpService(RsvpRepository rsvps, EventService eventService, CommunityAccessService access,
            ActivityService activity) {
        this.rsvps = rsvps;
        this.eventService = eventService;
        this.access = access;
        this.activity = activity;
    }

    /** Saves my answer, or changes the one I gave before. */
    @Transactional
    public EventResponse answer(Long communityId, Long eventId, Long userId, RsvpStatus status) {
        CommunityMember member = access.requireMember(communityId, userId);
        Event event = eventService.requireEvent(communityId, eventId);
        if (!event.getEventDate().isAfter(Instant.now())) {
            throw new ConflictException("This event has already started");
        }
        Optional<Rsvp> existing = rsvps.findByEventIdAndUserId(eventId, userId);
        boolean sameAnswer = existing.filter(rsvp -> rsvp.getStatus() == status).isPresent();
        if (!sameAnswer) {
            save(existing, event, member, status);
            activity.record(member.getCommunity(), member.getUser(), describe(status, event.getTitle()));
        }
        return eventService.describe(event, userId);
    }

    /** Lists who answered what: going first, then maybe, then not going. */
    @Transactional(readOnly = true)
    public List<RsvpResponse> list(Long communityId, Long eventId, Long userId) {
        access.requireMember(communityId, userId);
        eventService.requireEvent(communityId, eventId);
        return rsvps.findByEventId(eventId).stream()
                .map(RsvpResponse::from)
                .sorted(Comparator.comparing(RsvpResponse::status)
                        .thenComparing(RsvpResponse::name, String.CASE_INSENSITIVE_ORDER))
                .toList();
    }

    private void save(Optional<Rsvp> existing, Event event, CommunityMember member, RsvpStatus status) {
        if (existing.isPresent()) {
            existing.get().setStatus(status);
            return;
        }
        try {
            rsvps.saveAndFlush(new Rsvp(event, member.getUser(), status));
        } catch (DataIntegrityViolationException ex) {
            // Two first answers arrived at the same moment. The database kept only one.
            throw new ConflictException("Your answer was already saved. Please refresh the page.");
        }
    }

    private static String describe(RsvpStatus status, String title) {
        String text = switch (status) {
            case GOING -> "is going to";
            case MAYBE -> "may go to";
            case NOT_GOING -> "is not going to";
        };
        return text + " \"" + title + "\"";
    }
}
