package com.example.crew.service;

import com.example.crew.dto.MemberResponse;
import com.example.crew.entity.AuditEvent;
import com.example.crew.entity.CommunityMember;
import com.example.crew.entity.CommunityRole;
import com.example.crew.entity.NotificationType;
import com.example.crew.exception.ForbiddenException;
import com.example.crew.exception.InvalidFieldException;
import com.example.crew.exception.NotFoundException;
import com.example.crew.repository.CommunityMemberRepository;
import com.example.crew.repository.PollVoteRepository;
import com.example.crew.repository.RsvpRepository;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Lists, promotes, demotes and removes members. */
@Service
public class MemberService {

    private final CommunityMemberRepository members;
    private final RsvpRepository rsvps;
    private final PollVoteRepository pollVotes;
    private final BalanceService balances;
    private final CommunityAccessService access;
    private final ActivityService activity;
    private final NotificationService notifications;
    private final AuditService audit;

    public MemberService(CommunityMemberRepository members, RsvpRepository rsvps, PollVoteRepository pollVotes,
            BalanceService balances, CommunityAccessService access, ActivityService activity,
            NotificationService notifications, AuditService audit) {
        this.members = members;
        this.rsvps = rsvps;
        this.pollVotes = pollVotes;
        this.balances = balances;
        this.access = access;
        this.activity = activity;
        this.notifications = notifications;
        this.audit = audit;
    }

    /** Lists the owner first, then admins, then members. Only the owner and admins receive the emails. */
    @Transactional(readOnly = true)
    public List<MemberResponse> list(Long communityId, Long userId) {
        boolean showEmails = access.requireMember(communityId, userId).getRole() != CommunityRole.MEMBER;
        return members.findByCommunityId(communityId).stream()
                .sorted(Comparator.comparing(CommunityMember::getRole).thenComparing(CommunityMember::getJoinedAt))
                .map(member -> MemberResponse.from(member, showEmails))
                .toList();
    }

    /** Owner only: makes a member an admin, or an admin a member. */
    @Transactional
    public MemberResponse changeRole(Long communityId, Long userId, Long targetUserId, CommunityRole newRole) {
        CommunityMember owner = access.requireOwner(communityId, userId);
        if (newRole == CommunityRole.OWNER) {
            throw new InvalidFieldException("role", "Choose ADMIN or MEMBER");
        }
        CommunityMember target = requireTarget(communityId, targetUserId);
        if (target.getRole() == CommunityRole.OWNER) {
            throw new ForbiddenException("The owner's role cannot be changed");
        }
        if (target.getRole() != newRole) {
            target.setRole(newRole); // JPA saves this change by itself at the end of the transaction
            audit.record(AuditEvent.ROLE_CHANGED, userId,
                    "community " + communityId + ": user " + targetUserId + " is now " + newRole);
            String name = target.getUser().getName();
            activity.record(owner.getCommunity(), owner.getUser(),
                    newRole == CommunityRole.ADMIN ? "made " + name + " an admin" : "made " + name + " a member");
            notifications.tell(List.of(targetUserId), owner, NotificationType.ROLE, null,
                    newRole == CommunityRole.ADMIN ? "made you an admin" : "made you a member");
        }
        return MemberResponse.from(target, true);
    }

    /**
     * The owner can remove anyone else. An admin can remove only normal members.
     * A debt does not protect anyone from being removed. It stays visible until it is settled.
     */
    @Transactional
    public void remove(Long communityId, Long userId, Long targetUserId) {
        CommunityMember actor = access.requireAdmin(communityId, userId);
        balances.lock(communityId); // nobody can add an expense with this person at the same moment
        CommunityMember target = requireTarget(communityId, targetUserId);
        if (target.getRole() == CommunityRole.OWNER) {
            throw new ForbiddenException("The owner cannot be removed");
        }
        if (target.getRole() == CommunityRole.ADMIN && actor.getRole() != CommunityRole.OWNER) {
            throw new ForbiddenException("Only the owner can remove an admin");
        }
        deleteMembership(target);
        activity.record(actor.getCommunity(), actor.getUser(), "removed " + target.getUser().getName());
        notifications.tellRemoved(target.getUser(), actor);
        audit.record(AuditEvent.MEMBER_REMOVED, userId, "community " + communityId + ": user " + targetUserId);
    }

    /** Anyone except the owner can leave, but only after settling up. */
    @Transactional
    public void leave(Long communityId, Long userId) {
        CommunityMember member = access.requireMember(communityId, userId);
        if (member.getRole() == CommunityRole.OWNER) {
            throw new ForbiddenException("The owner cannot leave. Delete the community instead.");
        }
        balances.lock(communityId);
        balances.requireSettled(communityId, userId);
        deleteMembership(member);
        activity.record(member.getCommunity(), member.getUser(), "left the community");
    }

    /** Also removes answers to upcoming events, votes in open polls, and what the person was told. */
    private void deleteMembership(CommunityMember member) {
        Long communityId = member.getCommunity().getId();
        Long userId = member.getUser().getId();
        Instant now = Instant.now();
        rsvps.deleteUpcoming(communityId, userId, now);
        pollVotes.deleteFromOpenPolls(communityId, userId, now);
        notifications.forget(communityId, userId);
        members.delete(member);
    }

    private CommunityMember requireTarget(Long communityId, Long targetUserId) {
        return members.findByCommunityIdAndUserId(communityId, targetUserId)
                .orElseThrow(() -> new NotFoundException("This user is not a member of the community"));
    }
}
