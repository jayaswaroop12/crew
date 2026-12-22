package com.example.crew.service;

import com.example.crew.entity.CommunityMember;
import com.example.crew.entity.CommunityRole;
import com.example.crew.exception.ForbiddenException;
import com.example.crew.repository.CommunityMemberRepository;
import java.util.Set;
import org.springframework.stereotype.Service;

/** The one place that decides who may do what inside a community. */
@Service
public class CommunityAccessService {

    private final CommunityMemberRepository members;

    public CommunityAccessService(CommunityMemberRepository members) {
        this.members = members;
    }

    /**
     * Stops outsiders. A community that does not exist gives the same answer,
     * so nobody can find out which communities exist.
     */
    public CommunityMember requireMember(Long communityId, Long userId) {
        return members.findByCommunityIdAndUserId(communityId, userId)
                .orElseThrow(() -> new ForbiddenException("You do not have access to this community"));
    }

    /** Stops everyone except the owner and admins. */
    public CommunityMember requireAdmin(Long communityId, Long userId) {
        return requireRole(communityId, userId, Set.of(CommunityRole.OWNER, CommunityRole.ADMIN));
    }

    /** Stops everyone except the owner. */
    public CommunityMember requireOwner(Long communityId, Long userId) {
        return requireRole(communityId, userId, Set.of(CommunityRole.OWNER));
    }

    private CommunityMember requireRole(Long communityId, Long userId, Set<CommunityRole> allowed) {
        CommunityMember member = requireMember(communityId, userId);
        if (!allowed.contains(member.getRole())) {
            throw new ForbiddenException("Your role does not allow this");
        }
        return member;
    }
}
