package com.example.crew.dto;

import com.example.crew.entity.CommunityMember;
import com.example.crew.entity.CommunityRole;
import java.time.Instant;

/** One member in the member list. The email is private, so it is not included. */
public record MemberResponse(Long userId, String name, CommunityRole role, Instant joinedAt) {

    public static MemberResponse from(CommunityMember member) {
        return new MemberResponse(member.getUser().getId(), member.getUser().getName(), member.getRole(),
                member.getJoinedAt());
    }
}
