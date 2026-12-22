package com.example.crew.repository;

import com.example.crew.entity.Event;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

/** Reads and writes the events table. */
public interface EventRepository extends JpaRepository<Event, Long> {

    List<Event> findByCommunityIdOrderByEventDateAsc(Long communityId);
}
