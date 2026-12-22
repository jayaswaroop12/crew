package com.example.crew.service;

import com.example.crew.dto.CommunityResponse;
import com.example.crew.dto.InviteCodeResponse;
import com.example.crew.dto.InvitePreviewResponse;
import com.example.crew.entity.Community;
import com.example.crew.entity.CommunityMember;
import com.example.crew.entity.CommunityRole;
import com.example.crew.entity.User;
import com.example.crew.exception.ConflictException;
import com.example.crew.exception.NotFoundException;
import com.example.crew.repository.CommunityMemberRepository;
import com.example.crew.repository.CommunityRepository;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Handles invite links: preview, join and replace. */
@Service
public class InviteService {

    private final CommunityRepository communities;
    private final CommunityMemberRepository members;
    private final CommunityAccessService access;
    private final UserService userService;
    private final InviteCodeGenerator inviteCodes;
    private final ActivityService activity;

    public InviteService(CommunityRepository communities, CommunityMemberRepository members,
            CommunityAccessService access, UserService userService, InviteCodeGenerator inviteCodes,
            ActivityService activity) {
        this.communities = communities;
        this.members = members;
        this.access = access;
        this.userService = userService;
        this.inviteCodes = inviteCodes;
        this.activity = activity;
    }

    @Transactional(readOnly = true)
    public InvitePreviewResponse preview(String code) {
        return new InvitePreviewResponse(requireCommunity(code).getName());
    }

    /** Adds the user as a normal member. */
    @Transactional
    public CommunityResponse join(String code, Long userId) {
        Community community = requireCommunity(code);
        User user = userService.requireUser(userId);
        if (members.findByCommunityIdAndUserId(community.getId(), userId).isPresent()) {
            throw alreadyMember();
        }
        CommunityMember member;
        try {
            member = members.saveAndFlush(new CommunityMember(community, user, CommunityRole.MEMBER));
        } catch (DataIntegrityViolationException ex) {
            // A double click sent two requests. The database stopped the second one.
            throw alreadyMember();
        }
        activity.record(community, user, "joined the community");
        return CommunityResponse.from(member, members.countByCommunityId(community.getId()));
    }

    /** Makes a new invite code. The old link stops working. */
    @Transactional
    public InviteCodeResponse regenerate(Long communityId, Long userId) {
        CommunityMember admin = access.requireAdmin(communityId, userId);
        String code = inviteCodes.newCode();
        admin.getCommunity().setInviteCode(code);
        activity.record(admin.getCommunity(), admin.getUser(), "created a new invite link");
        return new InviteCodeResponse(code);
    }

    private Community requireCommunity(String code) {
        return communities.findByInviteCode(code)
                .orElseThrow(() -> new NotFoundException("This invite link is not valid"));
    }

    private static ConflictException alreadyMember() {
        return new ConflictException("You are already a member of this community");
    }
}
