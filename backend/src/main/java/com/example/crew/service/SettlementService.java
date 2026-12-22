package com.example.crew.service;

import com.example.crew.dto.SettlementRequest;
import com.example.crew.dto.SettlementResponse;
import com.example.crew.entity.CommunityMember;
import com.example.crew.entity.NotificationType;
import com.example.crew.entity.Settlement;
import com.example.crew.entity.User;
import com.example.crew.exception.ConflictException;
import com.example.crew.exception.ForbiddenException;
import com.example.crew.exception.InvalidFieldException;
import com.example.crew.exception.NotFoundException;
import com.example.crew.repository.SettlementRepository;
import com.example.crew.repository.UserRepository;
import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Records payments between members. Crew never moves real money. */
@Service
public class SettlementService {

    private final SettlementRepository settlements;
    private final UserRepository users;
    private final BalanceService balances;
    private final CommunityAccessService access;
    private final ActivityService activity;
    private final NotificationService notifications;

    public SettlementService(SettlementRepository settlements, UserRepository users, BalanceService balances,
            CommunityAccessService access, ActivityService activity, NotificationService notifications) {
        this.settlements = settlements;
        this.users = users;
        this.balances = balances;
        this.access = access;
        this.activity = activity;
        this.notifications = notifications;
    }

    /** Marks a payment as received. It can be a part of the debt, but never more than the debt. */
    @Transactional
    public SettlementResponse create(Long communityId, Long userId, SettlementRequest request) {
        CommunityMember me = access.requireMember(communityId, userId);
        balances.lock(communityId);
        requireReceiver(communityId, request.toUserId(), me);

        Map<Long, BigDecimal> all = balances.ofCommunity(communityId);
        BigDecimal owed = all.getOrDefault(request.fromUserId(), BigDecimal.ZERO).negate();
        BigDecimal most = owed.min(all.getOrDefault(request.toUserId(), BigDecimal.ZERO));
        if (most.signum() <= 0) {
            throw new ConflictException("This payment is no longer needed. Please refresh the page.");
        }
        if (request.amount().compareTo(most) > 0) {
            throw new InvalidFieldException("amount", "The payment can be at most " + Money.format(most));
        }
        User from = users.getReferenceById(request.fromUserId());
        User to = users.getReferenceById(request.toUserId());
        Settlement settlement = settlements.save(new Settlement(me.getCommunity(), from, to, request.amount()));
        record(me, "received", "recorded", settlement);
        tellPayer(me, "marked", "as received", settlement);
        return SettlementResponse.from(settlement, true);
    }

    /** Lists the payments, the newest first. */
    @Transactional(readOnly = true)
    public List<SettlementResponse> list(Long communityId, Long userId) {
        CommunityMember me = access.requireMember(communityId, userId);
        Set<Long> memberIds = balances.memberIds(communityId);
        return settlements.findByCommunityIdOrderByCreatedAtDescIdDesc(communityId).stream()
                .map(one -> SettlementResponse.from(one, BalanceService.actsFor(one.getTo().getId(), me, memberIds)))
                .toList();
    }

    /** Takes back a payment that was marked by mistake. The debt is there again. */
    @Transactional
    public void undo(Long communityId, Long settlementId, Long userId) {
        CommunityMember me = access.requireMember(communityId, userId);
        balances.lock(communityId);
        Settlement settlement = settlements.findByIdAndCommunityId(settlementId, communityId)
                .orElseThrow(() -> new NotFoundException("This payment does not exist"));
        requireReceiver(communityId, settlement.getTo().getId(), me);
        settlements.delete(settlement);
        record(me, "undid", "undid", settlement);
        tellPayer(me, "undid", "", settlement);
    }

    /** "Ravi marked your payment of ₹500.00 as received". Names the receiver only if someone else marked it. */
    private void tellPayer(CommunityMember me, String verb, String ending, Settlement settlement) {
        boolean mine = settlement.getTo().getId().equals(me.getUser().getId());
        String text = verb + " your payment of " + Money.format(settlement.getAmount())
                + (mine ? "" : " to " + settlement.getTo().getName()) + " " + ending;
        notifications.tell(List.of(settlement.getFrom().getId()), me, NotificationType.PAYMENT, null, text.strip());
    }

    private void requireReceiver(Long communityId, Long receiverId, CommunityMember me) {
        if (!BalanceService.actsFor(receiverId, me, balances.memberIds(communityId))) {
            throw new ForbiddenException("Only the person who receives the money can do this");
        }
    }

    /** "Asha received ₹500.00 from Ravi", or "Asha recorded ₹500.00 from Ravi to Meena" if Meena has left. */
    private void record(CommunityMember me, String myVerb, String otherVerb, Settlement settlement) {
        boolean mine = settlement.getTo().getId().equals(me.getUser().getId());
        String text = (mine ? myVerb : otherVerb) + " " + Money.format(settlement.getAmount()) + " from "
                + settlement.getFrom().getName();
        activity.record(me.getCommunity(), me.getUser(), mine ? text : text + " to " + settlement.getTo().getName());
    }
}
