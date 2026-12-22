package com.example.crew.service;

import com.example.crew.dto.EventRequest;
import com.example.crew.dto.EventResponse;
import com.example.crew.dto.RsvpCounts;
import com.example.crew.dto.UpcomingEventResponse;
import com.example.crew.entity.CommunityMember;
import com.example.crew.entity.Event;
import com.example.crew.entity.NotificationType;
import com.example.crew.entity.Rsvp;
import com.example.crew.entity.RsvpStatus;
import com.example.crew.exception.InvalidFieldException;
import com.example.crew.exception.NotFoundException;
import com.example.crew.repository.EventRepository;
import com.example.crew.repository.RsvpRepository;
import com.example.crew.repository.RsvpRepository.AnswerCount;
import java.time.Instant;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Creates, shows, edits and deletes events. */
@Service
public class EventService {

    private final EventRepository events;
    private final RsvpRepository rsvps;
    private final CommunityAccessService access;
    private final ActivityService activity;
    private final NotificationService notifications;

    public EventService(EventRepository events, RsvpRepository rsvps, CommunityAccessService access,
            ActivityService activity, NotificationService notifications) {
        this.events = events;
        this.rsvps = rsvps;
        this.access = access;
        this.activity = activity;
        this.notifications = notifications;
    }

    @Transactional
    public EventResponse create(Long communityId, Long userId, EventRequest request) {
        CommunityMember admin = access.requireAdmin(communityId, userId);
        requireFuture(request.eventDate());
        Event event = events.save(new Event(admin.getCommunity(), admin.getUser(), request.title().strip(),
                clean(request.description()), request.venue().strip(), request.eventDate(), request.budget()));
        activity.record(admin.getCommunity(), admin.getUser(), "created the event \"" + event.getTitle() + "\"");
        notifications.tellAll(admin, NotificationType.EVENT, event.getId(),
                "created the event \"" + event.getTitle() + "\"");
        return EventResponse.from(event, new RsvpCounts(0, 0, 0), null);
    }

    /** Lists all events by date, the earliest first. */
    @Transactional(readOnly = true)
    public List<EventResponse> list(Long communityId, Long userId) {
        access.requireMember(communityId, userId);
        Map<Long, List<AnswerCount>> counts = rsvps.countAnswers(communityId).stream()
                .collect(Collectors.groupingBy(AnswerCount::getEventId));
        Map<Long, RsvpStatus> mine = rsvps.findByEventCommunityIdAndUserId(communityId, userId).stream()
                .collect(Collectors.toMap(rsvp -> rsvp.getEvent().getId(), Rsvp::getStatus));
        return events.findByCommunityIdOrderByEventDateAsc(communityId).stream()
                .map(event -> EventResponse.from(event, toCounts(counts.getOrDefault(event.getId(), List.of())),
                        mine.get(event.getId())))
                .toList();
    }

    /** Lists the future events of all my communities, the earliest first. */
    @Transactional(readOnly = true)
    public List<UpcomingEventResponse> listMyUpcoming(Long userId) {
        return events.findUpcomingOfMyCommunities(userId, Instant.now());
    }

    @Transactional(readOnly = true)
    public EventResponse get(Long communityId, Long eventId, Long userId) {
        access.requireMember(communityId, userId);
        return describe(requireEvent(communityId, eventId), userId);
    }

    @Transactional
    public EventResponse update(Long communityId, Long eventId, Long userId, EventRequest request) {
        CommunityMember admin = access.requireAdmin(communityId, userId);
        Event event = requireEvent(communityId, eventId);
        // The text of a past event may be corrected, as long as its date stays the same
        if (!request.eventDate().equals(event.getEventDate())) {
            requireFuture(request.eventDate());
        }
        String changed = describeChange(event, request);
        event.update(request.title().strip(), clean(request.description()), request.venue().strip(),
                request.eventDate(), request.budget());
        activity.record(admin.getCommunity(), admin.getUser(), "edited the event \"" + event.getTitle() + "\"");
        if (changed != null) { // a new title or description is not worth a message
            notifications.tell(rsvps.findInterestedUserIds(eventId), admin, NotificationType.EVENT, eventId,
                    "changed " + changed + " of \"" + event.getTitle() + "\"");
        }
        return describe(event, userId);
    }

    /** Deletes the event. PostgreSQL also deletes its RSVPs. */
    @Transactional
    public void delete(Long communityId, Long eventId, Long userId) {
        CommunityMember admin = access.requireAdmin(communityId, userId);
        Event event = requireEvent(communityId, eventId);
        List<Long> interested = rsvps.findInterestedUserIds(eventId); // before the answers are deleted too
        events.delete(event);
        activity.record(admin.getCommunity(), admin.getUser(), "deleted the event \"" + event.getTitle() + "\"");
        notifications.tell(interested, admin, NotificationType.EVENT, null,
                "deleted the event \"" + event.getTitle() + "\"");
    }

    /** Says what people who plan to come must know, or null if the date, time and venue stay the same. */
    private static String describeChange(Event event, EventRequest request) {
        boolean newDate = !request.eventDate().equals(event.getEventDate());
        boolean newVenue = !request.venue().strip().equals(event.getVenue());
        if (newDate && newVenue) {
            return "the date, time and venue";
        }
        return newDate ? "the date and time" : newVenue ? "the venue" : null;
    }

    /** Finds an event of this community. An event of another community counts as not found. */
    Event requireEvent(Long communityId, Long eventId) {
        return events.findByIdAndCommunityId(eventId, communityId)
                .orElseThrow(() -> new NotFoundException("This event does not exist"));
    }

    /** Adds the answers to an event. */
    EventResponse describe(Event event, Long userId) {
        List<Rsvp> answers = rsvps.findByEventId(event.getId());
        Map<RsvpStatus, Long> totals = answers.stream()
                .collect(Collectors.groupingBy(Rsvp::getStatus, Collectors.counting()));
        RsvpStatus mine = answers.stream().filter(rsvp -> rsvp.getUser().getId().equals(userId))
                .map(Rsvp::getStatus).findFirst().orElse(null);
        return EventResponse.from(event, toCounts(totals), mine);
    }

    private static RsvpCounts toCounts(List<AnswerCount> answers) {
        Map<RsvpStatus, Long> totals = new EnumMap<>(RsvpStatus.class);
        answers.forEach(answer -> totals.put(answer.getStatus(), answer.getTotal()));
        return toCounts(totals);
    }

    private static RsvpCounts toCounts(Map<RsvpStatus, Long> totals) {
        return new RsvpCounts(totals.getOrDefault(RsvpStatus.GOING, 0L), totals.getOrDefault(RsvpStatus.MAYBE, 0L),
                totals.getOrDefault(RsvpStatus.NOT_GOING, 0L));
    }

    private static void requireFuture(Instant date) {
        if (!date.isAfter(Instant.now())) {
            throw new InvalidFieldException("eventDate", "Choose a date and time in the future");
        }
    }

    private static String clean(String text) {
        return text == null || text.isBlank() ? null : text.strip();
    }
}
