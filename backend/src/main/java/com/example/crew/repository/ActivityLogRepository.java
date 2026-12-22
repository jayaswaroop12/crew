package com.example.crew.repository;

import com.example.crew.entity.ActivityLog;
import java.util.List;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

/** Reads and writes the activity_log table. */
public interface ActivityLogRepository extends JpaRepository<ActivityLog, Long> {

    /** Newest actions first. Pageable limits how many rows are returned. */
    @EntityGraph(attributePaths = "user")
    List<ActivityLog> findByCommunityIdOrderByCreatedAtDescIdDesc(Long communityId, Pageable pageable);
}
