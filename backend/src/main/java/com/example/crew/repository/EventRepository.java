package com.example.crew.repository;

import com.example.crew.entity.Event;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

/** Reads and writes the events table. */
public interface EventRepository extends JpaRepository<Event, Long> {

    @EntityGraph(attributePaths = "createdBy")
    List<Event> findByCommunityIdOrderByEventDateAsc(Long communityId);

    /** Finds the event only if it belongs to this community. */
    @EntityGraph(attributePaths = {"createdBy", "community"})
    Optional<Event> findByIdAndCommunityId(Long id, Long communityId);
}
