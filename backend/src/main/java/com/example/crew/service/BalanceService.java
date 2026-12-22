package com.example.crew.service;

import com.example.crew.dto.BalancesResponse;
import com.example.crew.dto.BalancesResponse.PersonBalance;
import com.example.crew.dto.BalancesResponse.SuggestedPayment;
import com.example.crew.dto.MyBalanceResponse;
import com.example.crew.entity.CommunityMember;
import com.example.crew.entity.CommunityRole;
import com.example.crew.entity.User;
import com.example.crew.exception.ConflictException;
import com.example.crew.exception.ForbiddenException;
import com.example.crew.repository.CommunityMemberRepository;
import com.example.crew.repository.CommunityRepository;
import com.example.crew.repository.SettlementRepository;
import com.example.crew.repository.SettlementRepository.Balance;
import com.example.crew.repository.UserRepository;
import java.math.BigDecimal;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Works out who gets money and who owes money. Balances are never stored, so they can never be out of date. */
@Service
public class BalanceService {

    private final SettlementRepository settlements;
    private final CommunityRepository communities;
    private final CommunityMemberRepository members;
    private final UserRepository users;
    private final CommunityAccessService access;

    public BalanceService(SettlementRepository settlements, CommunityRepository communities,
            CommunityMemberRepository members, UserRepository users, CommunityAccessService access) {
        this.settlements = settlements;
        this.communities = communities;
        this.members = members;
        this.users = users;
        this.access = access;
    }

    /** Shows all members, and people who left with an open balance. */
    @Transactional(readOnly = true)
    public BalancesResponse get(Long communityId, Long userId) {
        CommunityMember me = access.requireMember(communityId, userId);
        Map<Long, BigDecimal> balances = ofCommunity(communityId);
        balances.values().removeIf(balance -> balance.signum() == 0);

        Map<Long, String> names = new HashMap<>();
        members.findByCommunityId(communityId).forEach(one -> names.put(one.getUser().getId(), one.getUser().getName()));
        Set<Long> memberIds = Set.copyOf(names.keySet());
        List<Long> gone = balances.keySet().stream().filter(id -> !memberIds.contains(id)).toList();
        for (User person : users.findAllById(gone)) {
            names.put(person.getId(), person.getName());
        }

        List<PersonBalance> people = names.entrySet().stream()
                .map(entry -> new PersonBalance(entry.getKey(), entry.getValue(),
                        balances.getOrDefault(entry.getKey(), BigDecimal.ZERO), !memberIds.contains(entry.getKey())))
                .sorted(Comparator.comparing(PersonBalance::balance).reversed()
                        .thenComparing(PersonBalance::name, String.CASE_INSENSITIVE_ORDER)
                        .thenComparing(PersonBalance::userId))
                .toList();
        List<SuggestedPayment> payments = DebtSimplifier.simplify(balances).stream()
                .map(payment -> new SuggestedPayment(payment.from(), names.get(payment.from()), payment.to(),
                        names.get(payment.to()), payment.amount(), actsFor(payment.to(), me, memberIds)))
                .toList();
        return new BalancesResponse(people, payments);
    }

    /** My balance in each of my communities, sorted by name. */
    @Transactional(readOnly = true)
    public List<MyBalanceResponse> listMine(Long userId) {
        Map<Long, BigDecimal> balances = toMap(settlements.balancesOfUser(userId));
        return members.findByUserId(userId).stream().map(CommunityMember::getCommunity)
                .map(community -> new MyBalanceResponse(community.getId(), community.getName(),
                        balances.getOrDefault(community.getId(), BigDecimal.ZERO)))
                .sorted(Comparator.comparing(MyBalanceResponse::communityName, String.CASE_INSENSITIVE_ORDER)
                        .thenComparing(MyBalanceResponse::communityId))
                .toList();
    }

    /** Every change to the money of a community calls this first, so that two changes can never mix. */
    void lock(Long communityId) {
        communities.findAndLock(communityId)
                .orElseThrow(() -> new ForbiddenException("You do not have access to this community"));
    }

    /** User ids and balances. People without any expense are missing. */
    Map<Long, BigDecimal> ofCommunity(Long communityId) {
        return toMap(settlements.balancesOfCommunity(communityId));
    }

    void requireSettled(Long communityId, Long userId) {
        if (ofCommunity(communityId).getOrDefault(userId, BigDecimal.ZERO).signum() != 0) {
            throw new ConflictException("Settle up first. You can leave when your balance is zero.");
        }
    }

    Set<Long> memberIds(Long communityId) {
        return members.findByCommunityId(communityId).stream().map(member -> member.getUser().getId())
                .collect(Collectors.toSet());
    }

    /**
     * Only the receiver may confirm or undo a payment, so nobody can delete their own debt.
     * If the receiver has left the community, the owner or an admin does it.
     */
    static boolean actsFor(Long receiverId, CommunityMember me, Set<Long> memberIds) {
        return receiverId.equals(me.getUser().getId())
                || (!memberIds.contains(receiverId) && me.getRole() != CommunityRole.MEMBER);
    }

    private static Map<Long, BigDecimal> toMap(List<Balance> balances) {
        Map<Long, BigDecimal> map = new HashMap<>();
        balances.forEach(balance -> map.put(balance.getId(), balance.getTotal()));
        return map;
    }
}
