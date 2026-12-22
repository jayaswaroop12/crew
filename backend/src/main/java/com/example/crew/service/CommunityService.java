package com.example.crew.service;

import com.example.crew.dto.CommunityResponse;
import com.example.crew.dto.CreateCommunityRequest;
import com.example.crew.entity.Community;
import com.example.crew.entity.CommunityMember;
import com.example.crew.entity.CommunityRole;
import com.example.crew.entity.User;
import com.example.crew.repository.CommunityMemberRepository;
import com.example.crew.repository.CommunityMemberRepository.MemberCount;
import com.example.crew.repository.CommunityRepository;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Creates, shows and deletes communities. */
@Service
public class CommunityService {

    private final CommunityRepository communities;
    private final CommunityMemberRepository members;
    private final CommunityAccessService access;
    private final UserService userService;
    private final InviteCodeGenerator inviteCodes;
    private final ActivityService activity;

    public CommunityService(CommunityRepository communities, CommunityMemberRepository members,
            CommunityAccessService access, UserService userService, InviteCodeGenerator inviteCodes,
            ActivityService activity) {
        this.communities = communities;
        this.members = members;
        this.access = access;
        this.userService = userService;
        this.inviteCodes = inviteCodes;
        this.activity = activity;
    }

    /** Creates a community. The creator becomes its owner. */
    @Transactional // the community and its owner are saved together, or not at all
    public CommunityResponse create(Long userId, CreateCommunityRequest request) {
        User user = userService.requireUser(userId);
        String description = request.description() == null || request.description().isBlank()
                ? null : request.description().strip();
        Community community = communities.save(
                new Community(request.name().strip(), description, inviteCodes.newCode(), user));
        CommunityMember owner = members.save(new CommunityMember(community, user, CommunityRole.OWNER));
        activity.record(community, user, "created the community");
        return CommunityResponse.from(owner, 1);
    }

    /** Lists the user's own communities by name. */
    @Transactional(readOnly = true)
    public List<CommunityResponse> listMine(Long userId) {
        Map<Long, Long> counts = members.countMembersOfMyCommunities(userId).stream()
                .collect(Collectors.toMap(MemberCount::getCommunityId, MemberCount::getTotal));
        return members.findByUserId(userId).stream()
                .map(member -> CommunityResponse.from(member, counts.getOrDefault(member.getCommunity().getId(), 1L)))
                .sorted(Comparator.comparing(CommunityResponse::name, String.CASE_INSENSITIVE_ORDER))
                .toList();
    }

    @Transactional(readOnly = true)
    public CommunityResponse get(Long communityId, Long userId) {
        CommunityMember member = access.requireMember(communityId, userId);
        return CommunityResponse.from(member, members.countByCommunityId(communityId));
    }

    /** Deletes the community and everything inside it. */
    @Transactional
    public void delete(Long communityId, Long userId) {
        access.requireOwner(communityId, userId);
        communities.deleteWithContents(communityId);
    }
}
