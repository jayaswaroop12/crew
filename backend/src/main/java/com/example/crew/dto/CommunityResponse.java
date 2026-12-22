package com.example.crew.dto;

import com.example.crew.entity.Community;
import com.example.crew.entity.CommunityMember;
import com.example.crew.entity.CommunityRole;
import com.fasterxml.jackson.annotation.JsonInclude;
import java.time.Instant;

/**
 * A community as seen by one member.
 *
 * @param myRole     role of the logged-in user
 * @param inviteCode left out of the JSON for normal members
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record CommunityResponse(Long id, String name, String description, CommunityRole myRole, long memberCount,
        String inviteCode, Instant createdAt) {

    public static CommunityResponse from(CommunityMember membership, long memberCount) {
        Community community = membership.getCommunity();
        boolean maySeeInvite = membership.getRole() != CommunityRole.MEMBER;
        return new CommunityResponse(community.getId(), community.getName(), community.getDescription(),
                membership.getRole(), memberCount, maySeeInvite ? community.getInviteCode() : null,
                community.getCreatedAt());
    }
}
