package com.example.crew.repository;

import com.example.crew.entity.Rsvp;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

/** Reads and writes the rsvps table. */
public interface RsvpRepository extends JpaRepository<Rsvp, Long> {

    Optional<Rsvp> findByEventIdAndUserId(Long eventId, Long userId);

    @EntityGraph(attributePaths = "user")
    List<Rsvp> findByEventId(Long eventId);
}
