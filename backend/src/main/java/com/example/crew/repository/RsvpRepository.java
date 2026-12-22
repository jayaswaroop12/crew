package com.example.crew.repository;

import com.example.crew.entity.Rsvp;
import com.example.crew.entity.RsvpStatus;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

/** Reads and writes the rsvps table. */
public interface RsvpRepository extends JpaRepository<Rsvp, Long> {

    Optional<Rsvp> findByEventIdAndUserId(Long eventId, Long userId);

    @EntityGraph(attributePaths = "user")
    List<Rsvp> findByEventId(Long eventId);

    /** All answers of one user in one community. */
    List<Rsvp> findByEventCommunityIdAndUserId(Long communityId, Long userId);

    /** Everyone who answered Going or Maybe. */
    @Query("SELECT r.user.id FROM Rsvp r WHERE r.event.id = :eventId AND r.status IN (GOING, MAYBE)")
    List<Long> findInterestedUserIds(Long eventId);

    /** How many people gave one answer to one event. */
    interface AnswerCount {
        Long getEventId();

        RsvpStatus getStatus();

        long getTotal();
    }

    /** Counts the answers of all events of a community with a single query. */
    @Query("""
            SELECT r.event.id AS eventId, r.status AS status, COUNT(r) AS total FROM Rsvp r
            WHERE r.event.community.id = :communityId GROUP BY r.event.id, r.status
            """)
    List<AnswerCount> countAnswers(Long communityId);

    /** Removes a leaving member's answers to events that have not started yet. */
    @Modifying
    @Query("""
            DELETE FROM Rsvp r WHERE r.user.id = :userId AND r.event.id IN
            (SELECT e.id FROM Event e WHERE e.community.id = :communityId AND e.eventDate > :now)
            """)
    void deleteUpcoming(Long communityId, Long userId, Instant now);
}
