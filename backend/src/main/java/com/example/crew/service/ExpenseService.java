package com.example.crew.service;

import com.example.crew.dto.ExpenseRequest;
import com.example.crew.dto.ExpenseResponse;
import com.example.crew.entity.CommunityMember;
import com.example.crew.entity.CommunityRole;
import com.example.crew.entity.Expense;
import com.example.crew.entity.NotificationType;
import com.example.crew.entity.SplitType;
import com.example.crew.entity.User;
import com.example.crew.exception.ForbiddenException;
import com.example.crew.exception.InvalidFieldException;
import com.example.crew.exception.NotFoundException;
import com.example.crew.repository.CommunityMemberRepository;
import com.example.crew.repository.ExpenseRepository;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Adds, shows, edits and deletes shared expenses. */
@Service
public class ExpenseService {

    private static final LocalDate EARLIEST = LocalDate.of(2000, 1, 1);

    private final ExpenseRepository expenses;
    private final CommunityMemberRepository members;
    private final BalanceService balances;
    private final CommunityAccessService access;
    private final ActivityService activity;
    private final NotificationService notifications;

    public ExpenseService(ExpenseRepository expenses, CommunityMemberRepository members, BalanceService balances,
            CommunityAccessService access, ActivityService activity, NotificationService notifications) {
        this.expenses = expenses;
        this.members = members;
        this.balances = balances;
        this.access = access;
        this.activity = activity;
        this.notifications = notifications;
    }

    /** Every member may add an expense, also one that someone else paid. */
    @Transactional
    public ExpenseResponse create(Long communityId, Long userId, ExpenseRequest request) {
        CommunityMember me = access.requireMember(communityId, userId);
        balances.lock(communityId);
        Expense expense = new Expense(me.getCommunity(), me.getUser());
        fill(expense, request, currentMembers(communityId));
        expenses.save(expense);
        record(me, "added", expense);
        Set<Long> involved = new HashSet<>(Set.of(expense.getPaidBy().getId()));
        expense.getSplits().forEach(split -> involved.add(split.getUser().getId()));
        notifications.tell(involved, me, NotificationType.EXPENSE, expense.getId(), describe("added", expense));
        return ExpenseResponse.from(expense, true);
    }

    /** Lists the expenses, the newest day first. */
    @Transactional(readOnly = true)
    public List<ExpenseResponse> list(Long communityId, Long userId) {
        CommunityMember me = access.requireMember(communityId, userId);
        return expenses.findByCommunityIdOrderByExpenseDateDescIdDesc(communityId).stream()
                .map(expense -> ExpenseResponse.from(expense, mayEdit(expense, me))).toList();
    }

    @Transactional(readOnly = true)
    public ExpenseResponse get(Long communityId, Long expenseId, Long userId) {
        CommunityMember me = access.requireMember(communityId, userId);
        Expense expense = requireExpense(communityId, expenseId);
        return ExpenseResponse.from(expense, mayEdit(expense, me));
    }

    @Transactional
    public ExpenseResponse update(Long communityId, Long expenseId, Long userId, ExpenseRequest request) {
        CommunityMember me = access.requireMember(communityId, userId);
        Expense expense = lockForChange(communityId, expenseId, me);
        // People who left may stay in an old expense, but nobody can add them to it
        Map<Long, User> people = currentMembers(communityId);
        people.put(expense.getPaidBy().getId(), expense.getPaidBy());
        expense.getSplits().forEach(split -> people.put(split.getUser().getId(), split.getUser()));
        fill(expense, request, people);
        record(me, "edited", expense);
        return ExpenseResponse.from(expense, true);
    }

    /** Deletes the expense and its shares. All balances change at once. */
    @Transactional
    public void delete(Long communityId, Long expenseId, Long userId) {
        CommunityMember me = access.requireMember(communityId, userId);
        Expense expense = lockForChange(communityId, expenseId, me);
        expenses.delete(expense);
        record(me, "deleted", expense);
    }

    private Expense lockForChange(Long communityId, Long expenseId, CommunityMember me) {
        balances.lock(communityId);
        Expense expense = requireExpense(communityId, expenseId);
        if (!mayEdit(expense, me)) {
            throw new ForbiddenException("Only the person who added this expense, the owner or an admin can do this");
        }
        return expense;
    }

    private static boolean mayEdit(Expense expense, CommunityMember me) {
        return me.getRole() != CommunityRole.MEMBER || expense.getCreatedBy().getId().equals(me.getUser().getId());
    }

    /** Checks the input, works out the shares and writes both into the expense. */
    private static void fill(Expense expense, ExpenseRequest request, Map<Long, User> people) {
        // It can already be tomorrow for the user. UTC+14 is the first place on Earth where a new day starts.
        if (request.expenseDate().isAfter(LocalDate.now(ZoneOffset.ofHours(14)))) {
            throw new InvalidFieldException("expenseDate", "Choose today or an earlier day");
        }
        if (request.expenseDate().isBefore(EARLIEST)) {
            throw new InvalidFieldException("expenseDate", "Choose a day after 1 January 2000");
        }
        if (!people.containsKey(request.paidById())) {
            throw new InvalidFieldException("paidById", "Choose a member of this community");
        }
        Map<Long, BigDecimal> values = new HashMap<>();
        for (ExpenseRequest.Share share : request.shares()) {
            if (!people.containsKey(share.userId())) {
                throw new InvalidFieldException("shares", "Choose members of this community");
            }
            if (values.containsKey(share.userId())) {
                throw new InvalidFieldException("shares", "Choose each person only once");
            }
            values.put(share.userId(), share.value());
        }
        Map<Long, BigDecimal> shares = SplitCalculator.split(request.amount(), request.splitType(), values);
        expense.update(request.title().strip(), request.amount(), people.get(request.paidById()),
                request.expenseDate());
        expense.share(request.splitType(), shares, request.splitType() == SplitType.PERCENT ? values : Map.of(),
                people);
    }

    private Map<Long, User> currentMembers(Long communityId) {
        Map<Long, User> people = new HashMap<>();
        members.findByCommunityId(communityId).forEach(member -> people.put(member.getUser().getId(), member.getUser()));
        return people;
    }

    private Expense requireExpense(Long communityId, Long expenseId) {
        return expenses.findByIdAndCommunityId(expenseId, communityId)
                .orElseThrow(() -> new NotFoundException("This expense does not exist"));
    }

    private void record(CommunityMember me, String verb, Expense expense) {
        activity.record(me.getCommunity(), me.getUser(), describe(verb, expense));
    }

    private static String describe(String verb, Expense expense) {
        String amount = Money.format(expense.getAmount());
        return "%s the expense \"%s\" (%s)".formatted(verb, expense.getTitle(), amount);
    }
}
