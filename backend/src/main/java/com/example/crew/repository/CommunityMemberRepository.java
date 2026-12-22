package com.example.crew.repository;

import com.example.crew.entity.CommunityMember;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

/** Reads and writes the community_members table. */
public interface CommunityMemberRepository extends JpaRepository<CommunityMember, Long> {

    /** Used to check a user's role. Empty means the user is an outsider. */
    Optional<CommunityMember> findByCommunityIdAndUserId(Long communityId, Long userId);

    // EntityGraph loads the users in the same query, instead of one extra query per member
    @EntityGraph(attributePaths = "user")
    List<CommunityMember> findByCommunityId(Long communityId);

    @EntityGraph(attributePaths = "community")
    List<CommunityMember> findByUserId(Long userId);
}
