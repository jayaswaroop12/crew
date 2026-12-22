package com.example.crew.repository;

import com.example.crew.entity.Community;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

/** Reads and writes the communities table. */
public interface CommunityRepository extends JpaRepository<Community, Long> {

    Optional<Community> findByInviteCode(String inviteCode);

    /** PostgreSQL also deletes the members, events, RSVPs and activity (ON DELETE CASCADE). */
    @Modifying
    @Query("DELETE FROM Community c WHERE c.id = :id")
    void deleteWithContents(Long id);
}
