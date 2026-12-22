package com.example.crew.repository;

import com.example.crew.entity.Community;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

/** Reads and writes the communities table. */
public interface CommunityRepository extends JpaRepository<Community, Long> {

    Optional<Community> findByInviteCode(String inviteCode);

    /** Locks the community until the transaction ends, so that changes to its money happen one after the other. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT c FROM Community c WHERE c.id = :id")
    Optional<Community> findAndLock(Long id);

    /** PostgreSQL also deletes everything inside, such as members, events and expenses (ON DELETE CASCADE). */
    @Modifying
    @Query("DELETE FROM Community c WHERE c.id = :id")
    void deleteWithContents(Long id);
}
