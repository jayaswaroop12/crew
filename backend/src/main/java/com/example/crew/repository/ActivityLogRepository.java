package com.example.crew.repository;

import com.example.crew.entity.ActivityLog;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Slice;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

/** Reads and writes the activity_log table. */
public interface ActivityLogRepository extends JpaRepository<ActivityLog, Long> {

    /** Newest actions first. Pageable limits the rows, and Slice knows if there are more. */
    @EntityGraph(attributePaths = "user")
    Slice<ActivityLog> findByCommunityIdOrderByCreatedAtDescIdDesc(Long communityId, Pageable pageable);
}
