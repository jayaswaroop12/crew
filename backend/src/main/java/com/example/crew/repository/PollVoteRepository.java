package com.example.crew.repository;

import com.example.crew.entity.PollVote;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

/** Reads and writes the poll_votes table. */
public interface PollVoteRepository extends JpaRepository<PollVote, Long> {

    boolean existsByPollId(Long pollId);

    /** The options that one user chose in these polls. */
    List<PollVote> findByPollIdInAndUserId(Collection<Long> pollIds, Long userId);

    /** All votes of one poll with the names. Never use this for an anonymous poll. */
    @EntityGraph(attributePaths = "user")
    List<PollVote> findByPollId(Long pollId);

    /** A number that belongs to an option or a poll. */
    interface Total {
        Long getId();

        long getTotal();
    }

    @Query("SELECT v.option.id AS id, COUNT(v) AS total FROM PollVote v WHERE v.poll.id IN :pollIds GROUP BY v.option.id")
    List<Total> countVotesPerOption(Collection<Long> pollIds);

    /** Counts people. Someone who chose three options counts once. */
    @Query("""
            SELECT v.poll.id AS id, COUNT(DISTINCT v.user.id) AS total FROM PollVote v
            WHERE v.poll.id IN :pollIds GROUP BY v.poll.id
            """)
    List<Total> countVotersPerPoll(Collection<Long> pollIds);

    /** Removes a leaving member's votes from polls that are still open. */
    @Modifying
    @Query("""
            DELETE FROM PollVote v WHERE v.user.id = :userId AND v.poll.id IN
            (SELECT p.id FROM Poll p WHERE p.community.id = :communityId AND p.deadline > :now)
            """)
    void deleteFromOpenPolls(Long communityId, Long userId, Instant now);
}
