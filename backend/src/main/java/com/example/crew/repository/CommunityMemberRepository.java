package com.example.crew.repository;

import com.example.crew.entity.CommunityMember;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

/** Reads and writes the community_members table. */
public interface CommunityMemberRepository extends JpaRepository<CommunityMember, Long> {

    /** Used to check a user's role. Empty means the user is an outsider. */
    @EntityGraph(attributePaths = {"community", "user"})
    Optional<CommunityMember> findByCommunityIdAndUserId(Long communityId, Long userId);

    // EntityGraph loads the users in the same query, instead of one extra query per member
    @EntityGraph(attributePaths = "user")
    List<CommunityMember> findByCommunityId(Long communityId);

    @EntityGraph(attributePaths = "community")
    List<CommunityMember> findByUserId(Long userId);

    long countByCommunityId(Long communityId);

    /** Number of members in one community. */
    interface MemberCount {
        Long getCommunityId();

        long getTotal();
    }

    /** Counts the members of all communities of a user with a single query. */
    @Query("""
            SELECT m.community.id AS communityId, COUNT(m) AS total FROM CommunityMember m
            WHERE m.community.id IN (SELECT mine.community.id FROM CommunityMember mine WHERE mine.user.id = :userId)
            GROUP BY m.community.id
            """)
    List<MemberCount> countMembersOfMyCommunities(Long userId);
}
