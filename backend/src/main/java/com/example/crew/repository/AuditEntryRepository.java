package com.example.crew.repository;

import com.example.crew.entity.AuditEntry;
import java.time.Instant;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

/** Database access for the audit log. */
public interface AuditEntryRepository extends JpaRepository<AuditEntry, Long> {

    @Modifying
    @Query("DELETE FROM AuditEntry e WHERE e.createdAt < :time")
    int deleteCreatedBefore(Instant time);
}
