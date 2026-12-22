package com.example.crew.repository;

import com.example.crew.entity.Poll;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

/** Reads and writes the polls table and its options. */
public interface PollRepository extends JpaRepository<Poll, Long> {

    /** The polls of one community, the newest first. */
    @EntityGraph(attributePaths = {"options", "createdBy", "community"})
    List<Poll> findByCommunityIdOrderByCreatedAtDescIdDesc(Long communityId);

    /** Finds the poll only if it belongs to this community. */
    @EntityGraph(attributePaths = {"options", "createdBy", "community"})
    Optional<Poll> findByIdAndCommunityId(Long id, Long communityId);

    /** The polls of all communities this user belongs to, the newest first. */
    @EntityGraph(attributePaths = {"options", "createdBy", "community"})
    @Query("""
            SELECT p FROM Poll p
            WHERE EXISTS (SELECT m.id FROM CommunityMember m WHERE m.community = p.community AND m.user.id = :userId)
            ORDER BY p.createdAt DESC, p.id DESC
            """)
    List<Poll> findOfMyCommunities(Long userId);

    /**
     * Like findByIdAndCommunityId, but also locks the poll until the transaction ends.
     * Other votes and edits of this poll wait, so they can never mix.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM Poll p WHERE p.id = :id AND p.community.id = :communityId")
    Optional<Poll> findAndLock(Long id, Long communityId);
}
