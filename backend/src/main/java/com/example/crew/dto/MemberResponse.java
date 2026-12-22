package com.example.crew.dto;

import com.example.crew.entity.CommunityMember;
import com.example.crew.entity.CommunityRole;
import com.fasterxml.jackson.annotation.JsonInclude;
import java.time.Instant;

/** One member in the member list. The email is private: normal members get an answer without this field. */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record MemberResponse(Long userId, String name, String email, CommunityRole role, Instant joinedAt) {

    public static MemberResponse from(CommunityMember member, boolean showEmail) {
        return new MemberResponse(member.getUser().getId(), member.getUser().getName(),
                showEmail ? member.getUser().getEmail() : null, member.getRole(), member.getJoinedAt());
    }
}
