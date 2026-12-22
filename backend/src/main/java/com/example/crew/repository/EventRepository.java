package com.example.crew.repository;

import com.example.crew.dto.UpcomingEventResponse;
import com.example.crew.entity.Event;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

/** Reads and writes the events table. */
public interface EventRepository extends JpaRepository<Event, Long> {

    @EntityGraph(attributePaths = "createdBy")
    List<Event> findByCommunityIdOrderByEventDateAsc(Long communityId);

    /** Finds the event only if it belongs to this community. */
    @EntityGraph(attributePaths = {"createdBy", "community"})
    Optional<Event> findByIdAndCommunityId(Long id, Long communityId);

    /** Future events of all communities this user belongs to, with the user's own answer, in one query. */
    @Query("""
            SELECT new com.example.crew.dto.UpcomingEventResponse(
                e.id, c.id, c.name, e.title, e.venue, e.eventDate, r.status)
            FROM Event e JOIN e.community c LEFT JOIN Rsvp r ON r.event = e AND r.user.id = :userId
            WHERE e.eventDate > :now
              AND EXISTS (SELECT m.id FROM CommunityMember m WHERE m.community = c AND m.user.id = :userId)
            ORDER BY e.eventDate, e.id
            """)
    List<UpcomingEventResponse> findUpcomingOfMyCommunities(Long userId, Instant now);
}
