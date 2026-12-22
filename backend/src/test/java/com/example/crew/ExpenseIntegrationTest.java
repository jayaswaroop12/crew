package com.example.crew;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.empty;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.example.crew.entity.ActivityLog;
import com.example.crew.entity.Community;
import com.example.crew.entity.CommunityMember;
import com.example.crew.entity.CommunityRole;
import com.example.crew.entity.User;
import com.example.crew.repository.ExpenseRepository;
import com.example.crew.repository.SettlementRepository;
import com.jayway.jsonpath.JsonPath;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.ResultActions;

/** Tests expenses, balances and settling up. */
class ExpenseIntegrationTest extends CommunityTestBase {

    private static final String EXPENSES = "/api/communities/{id}/expenses";
    private static final String BALANCES = "/api/communities/{id}/balances";
    private static final String SETTLEMENTS = "/api/communities/{id}/settlements";

    @Autowired private ExpenseRepository expenses;
    @Autowired private SettlementRepository settlements;

    // ---- Expenses ----

    @Test
    void anyMemberAddsAnExpenseThatSomeoneElsePaid() throws Exception {
        send("POST", fill(EXPENSES), json(" Dinner ", "100", owner, "EQUAL", equal(owner, member, target)), member)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.title").value("Dinner"))
                .andExpect(jsonPath("$.paidBy").value("Owner"))
                .andExpect(jsonPath("$.createdBy").value("Member"))
                .andExpect(jsonPath("$.shares[*].name", contains("Member", "Owner", "Target")))
                .andExpect(jsonPath("$.shares[*].amount", contains(33.33, 33.34, 33.33)))
                .andExpect(jsonPath("$.mayEdit").value(true));

        assertBalances(Map.of("Owner", "66.66", "Member", "-33.33", "Target", "-33.33", "Admin", "0"));
        assertThat(actions()).containsExactly("added the expense \"Dinner\" (₹100.00)");
    }

    @Test
    void splitsByExactAmountsAndPercentages() throws Exception {
        send("POST", fill(EXPENSES), json("Cab", "500", admin, "EXACT",
                share(admin, "120.50"), share(member, "379.50")), admin)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.shares[*].amount", contains(120.5, 379.5)))
                .andExpect(jsonPath("$.shares[0].percentage").isEmpty());
        send("POST", fill(EXPENSES), json("Tent", "1000", admin, "PERCENT",
                share(admin, "33.33"), share(member, "66.67")), admin)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.shares[*].amount", contains(333.3, 666.7)))
                .andExpect(jsonPath("$.shares[*].percentage", contains(33.33, 66.67)));

        assertBalances(Map.of("Admin", "1046.20", "Member", "-1046.20", "Owner", "0", "Target", "0"));
    }

    @Test
    void rejectsBadExpenses() throws Exception {
        send("POST", fill(EXPENSES), "{\"title\":\" \",\"amount\":-5,\"shares\":[]}", member)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.title").value("Title is required"))
                .andExpect(jsonPath("$.fieldErrors.amount").value("Amount must be more than 0"))
                .andExpect(jsonPath("$.fieldErrors.paidById").value("Choose who paid"))
                .andExpect(jsonPath("$.fieldErrors.expenseDate").value("Date is required"))
                .andExpect(jsonPath("$.fieldErrors.splitType").value("Choose how to split"))
                .andExpect(jsonPath("$.fieldErrors.shares").value("Choose at least one person"));

        assertRefused("amount", "Amount can have at most 10 digits and 2 decimals",
                json("A", "10.001", owner, "EQUAL", equal(owner)));
        assertRefused("paidById", "Choose a member of this community",
                json("A", "10", outsider, "EQUAL", equal(owner)));
        assertRefused("shares", "Choose members of this community",
                json("A", "10", owner, "EQUAL", equal(owner, outsider)));
        assertRefused("shares", "Choose each person only once", json("A", "10", owner, "EQUAL", equal(owner, owner)));
        assertRefused("shares", "The shares must add up to ₹10.00",
                json("A", "10", owner, "EXACT", share(owner, "5"), share(member, "4.99")));
        assertRefused("shares", "The percentages must add up to 100",
                json("A", "10", owner, "PERCENT", share(owner, "50"), share(member, "49")));
        assertRefused("expenseDate", "Choose today or an earlier day",
                json("A", "10", owner, "EQUAL", equal(owner)).replace("2026-12-20", LocalDate.now().plusDays(3) + ""));
        assertRefused("expenseDate", "Choose a day after 1 January 2000",
                json("A", "10", owner, "EQUAL", equal(owner)).replace("2026-12-20", "1999-12-31"));
        for (String body : List.of(json("A", "10", owner, "HALF", equal(owner)),
                json("A", "10", owner, "EXACT", share(owner, "-10")), json("A", "10", owner, "EQUAL", "null"),
                json("A", "10", owner, "EQUAL", "{}"))) {
            send("POST", fill(EXPENSES), body, member).andExpect(status().isBadRequest());
        }
        assertThat(expenses.count()).isZero();
    }

    @Test
    void onlyWhoeverAddedItAndAdminsMayEditOrDelete() throws Exception {
        String path = add(member, json("Dinner", "90", owner, "EQUAL", equal(owner, member, target)));
        String changed = json("Lunch", "60", target, "EQUAL", equal(member, target));

        // Owner paid and Target shares it, but Member added it
        send("GET", path, null, target).andExpect(jsonPath("$.mayEdit").value(false));
        assertThat(message(send("PUT", path, changed, target).andExpect(status().isForbidden())))
                .isEqualTo("Only the person who added this expense, the owner or an admin can do this");
        send("DELETE", path, null, target).andExpect(status().isForbidden());

        for (User editor : List.of(member, admin, owner)) {
            send("GET", path, null, editor).andExpect(jsonPath("$.mayEdit").value(true));
            send("PUT", path, changed, editor).andExpect(status().isOk())
                    .andExpect(jsonPath("$.shares[*].name", contains("Member", "Target")));
        }
        assertBalances(Map.of("Target", "30", "Member", "-30", "Owner", "0", "Admin", "0"));

        send("DELETE", path, null, member).andExpect(status().isNoContent());
        send("GET", path, null, member).andExpect(status().isNotFound());
        assertBalances(Map.of("Target", "0", "Member", "0", "Owner", "0", "Admin", "0"));
        assertThat(actions()).contains("edited the expense \"Lunch\" (₹60.00)", "deleted the expense \"Lunch\" (₹60.00)");
    }

    @Test
    void listsTheNewestDayFirst() throws Exception {
        add(member, json("Old", "10", owner, "EQUAL", equal(owner)).replace("2026-12-20", "2026-11-01"));
        add(member, json("New", "10", owner, "EQUAL", equal(owner)));
        add(member, json("Older", "10", owner, "EQUAL", equal(owner)).replace("2026-12-20", "2026-10-01"));
        send("GET", fill(EXPENSES), null, target)
                .andExpect(jsonPath("$[*].title", contains("New", "Old", "Older")))
                .andExpect(jsonPath("$[0].expenseDate").value("2026-12-20"));
    }

    @Test
    void moneyOfAnotherCommunityIsNotFound() throws Exception {
        String expense = add(owner, json("Dinner", "100", owner, "EQUAL", equal(owner, target)));
        String payment = pay(owner, target, owner, "10");
        Community other = communities.save(new Community("Other", null, "invite-2", outsider));
        members.save(new CommunityMember(other, outsider, CommunityRole.OWNER));
        String here = "/api/communities/" + community.getId();
        String there = "/api/communities/" + other.getId();

        send("GET", expense.replace(here, there), null, outsider).andExpect(status().isNotFound());
        send("PUT", expense.replace(here, there), json("X", "1", outsider, "EQUAL", equal(outsider)), outsider)
                .andExpect(status().isNotFound());
        send("DELETE", expense.replace(here, there), null, outsider).andExpect(status().isNotFound());
        send("DELETE", payment.replace(here, there), null, outsider).andExpect(status().isNotFound());
        send("GET", there + "/balances", null, outsider).andExpect(jsonPath("$.payments", empty()));
        assertThat(expenses.count()).isEqualTo(1);
        assertThat(settlements.count()).isEqualTo(1);
    }

    // ---- Settle up ----

    @Test
    void onlyTheReceiverConfirmsAndUndoesAPayment() throws Exception {
        add(member, json("Dinner", "100", member, "EQUAL", equal(member, target)));
        send("GET", fill(BALANCES), null, member)
                .andExpect(jsonPath("$.payments", hasSize(1)))
                .andExpect(jsonPath("$.payments[0].from").value("Target"))
                .andExpect(jsonPath("$.payments[0].to").value("Member"))
                .andExpect(jsonPath("$.payments[0].amount").value(50.0))
                .andExpect(jsonPath("$.payments[0].mayConfirm").value(true));

        String body = payment(target, member, "20");
        for (User other : List.of(target, admin, owner)) { // not even the owner, and never the person who owes
            send("GET", fill(BALANCES), null, other).andExpect(jsonPath("$.payments[0].mayConfirm").value(false));
            assertThat(message(send("POST", fill(SETTLEMENTS), body, other).andExpect(status().isForbidden())))
                    .isEqualTo("Only the person who receives the money can do this");
        }
        String paid = pay(member, target, member, "20"); // a part of the debt
        assertBalances(Map.of("Member", "30", "Target", "-30", "Owner", "0", "Admin", "0"));

        for (User other : List.of(target, admin, owner)) {
            send("GET", fill(SETTLEMENTS), null, other).andExpect(jsonPath("$[0].mayUndo").value(false));
            send("DELETE", paid, null, other).andExpect(status().isForbidden());
        }
        send("DELETE", paid, null, member).andExpect(status().isNoContent());
        send("DELETE", paid, null, member).andExpect(status().isNotFound());
        assertBalances(Map.of("Member", "50", "Target", "-50", "Owner", "0", "Admin", "0"));
        assertThat(actions()).endsWith("received ₹20.00 from Target", "undid ₹20.00 from Target");
    }

    @Test
    void aPaymentIsNeverMoreThanTheDebt() throws Exception {
        add(member, json("Dinner", "100", member, "EQUAL", equal(member, target)));
        send("POST", fill(SETTLEMENTS), payment(target, member, "50.01"), member)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.amount").value("The payment can be at most ₹50.00"));
        send("POST", fill(SETTLEMENTS), payment(target, member, "0"), member).andExpect(status().isBadRequest());
        send("POST", fill(SETTLEMENTS), "{}", member).andExpect(status().isBadRequest());
        // Owner owes nothing, and nobody can pay themselves
        send("POST", fill(SETTLEMENTS), payment(owner, member, "1"), member).andExpect(status().isConflict());
        send("POST", fill(SETTLEMENTS), payment(member, member, "1"), member).andExpect(status().isConflict());
        send("POST", fill(SETTLEMENTS), payment(outsider, member, "1"), member).andExpect(status().isConflict());
        assertThat(settlements.count()).isZero();
    }

    /** Without the lock, two quick clicks could count the same payment twice. */
    @Test
    void twoClicksAtTheSameMomentCountOnlyOnce() throws Exception {
        try (var threads = Executors.newFixedThreadPool(6)) {
            for (int round = 1; round <= 5; round++) {
                add(member, json("Dinner", "100", member, "EQUAL", equal(member, target)));
                Callable<Integer> click = () -> send("POST", fill(SETTLEMENTS), payment(target, member, "50"), member)
                        .andReturn().getResponse().getStatus();
                List<Integer> answers = new ArrayList<>();
                for (Future<Integer> answer : threads.invokeAll(Collections.nCopies(6, click))) {
                    answers.add(answer.get());
                }
                assertThat(answers).containsOnlyOnce(201).containsOnly(201, 409);
                assertThat(settlements.count()).isEqualTo(round);
            }
        }
    }

    // ---- Leaving ----

    @ParameterizedTest
    @CsvSource({"owes money, 100", "gets money, -100"})
    void nobodyLeavesWithAnOpenBalance(String how, int sign) throws Exception {
        User payer = sign > 0 ? owner : target;
        User other = sign > 0 ? target : owner;
        String path = add(owner, json("Dinner", "100", payer, "EQUAL", equal(other)));

        assertThat(message(send("DELETE", fill("/api/communities/{id}/members/me"), null, target)
                .andExpect(status().isConflict())))
                .isEqualTo("Settle up first. You can leave when your balance is zero.");
        send("DELETE", path, null, owner).andExpect(status().isNoContent());
        send("DELETE", fill("/api/communities/{id}/members/me"), null, target).andExpect(status().isNoContent());
        send("GET", fill(BALANCES), null, owner).andExpect(jsonPath("$.people[*].name", hasSize(3)));
    }

    @Test
    void balanceOfARemovedPersonStaysUntilItIsSettled() throws Exception {
        String path = add(owner, json("Hotel", "300", target, "EQUAL", equal(owner, member, target)));
        send("DELETE", fill("/api/communities/{id}/members/{target}"), null, admin).andExpect(status().isNoContent());

        send("GET", fill(BALANCES), null, member)
                .andExpect(jsonPath("$.people[0].name").value("Target"))
                .andExpect(jsonPath("$.people[0].left").value(true))
                .andExpect(jsonPath("$.people[0].balance").value(200.0))
                .andExpect(jsonPath("$.payments[*].mayConfirm", contains(false, false)));
        send("GET", fill(BALANCES), null, target).andExpect(status().isForbidden());

        // The receiver is gone, so the owner or an admin confirms. A member still cannot.
        send("POST", fill(SETTLEMENTS), payment(member, target, "100"), member).andExpect(status().isForbidden());
        send("GET", fill(BALANCES), null, admin)
                .andExpect(jsonPath("$.payments[*].mayConfirm", contains(true, true)));
        pay(admin, member, target, "100");
        assertThat(actions()).endsWith("recorded ₹100.00 from Member to Target");

        // Target may stay in the old expense, but cannot be added to a new one
        send("PUT", path, json("Hotel", "330", target, "EQUAL", equal(owner, member, target)), admin)
                .andExpect(status().isOk());
        assertRefused("shares", "Choose members of this community",
                json("New", "10", owner, "EQUAL", equal(owner, target)));
        pay(owner, owner, target, "110");
        pay(owner, member, target, "10");
        send("GET", fill(BALANCES), null, member).andExpect(jsonPath("$.people[*].name",
                contains("Admin", "Member", "Owner"))); // everything is settled, so Target disappears
    }

    // ---- My balances ----

    @Test
    void myBalancesCoverOnlyMyCommunities() throws Exception {
        Community books = communities.save(new Community("Books", null, "invite-2", member));
        members.save(new CommunityMember(books, member, CommunityRole.OWNER));
        add(owner, json("Dinner", "100", owner, "EQUAL", equal(owner, member)));

        send("GET", "/api/me/balances", null, member)
                .andExpect(jsonPath("$[*].communityName", contains("Books", "Trekkers")))
                .andExpect(jsonPath("$[*].balance", contains(0, -50.0)));
        send("GET", "/api/me/balances", null, outsider).andExpect(jsonPath("$", empty()));
    }

    /** Random expenses, changes and deletions. The sum must stay zero, and the suggested payments must settle all. */
    @Test
    void balancesAlwaysAddUpToZero() throws Exception {
        Random random = new Random(2026);
        List<User> people = List.of(owner, admin, member, target);
        List<String> paths = new ArrayList<>();
        for (int i = 0; i < 40; i++) {
            List<User> sharing = new ArrayList<>(people);
            Collections.shuffle(sharing, random);
            String body = json("E" + i, BigDecimal.valueOf(random.nextLong(1, 500_000), 2).toPlainString(),
                    people.get(random.nextInt(4)), "EQUAL",
                    equal(sharing.subList(0, random.nextInt(1, 5)).toArray(User[]::new)));
            switch (i % 4) {
                case 3 -> send("PUT", paths.get(random.nextInt(paths.size())), body, owner).andExpect(status().isOk());
                case 2 -> send("DELETE", paths.removeLast(), null, owner).andExpect(status().isNoContent());
                default -> paths.add(add(owner, body));
            }
            assertThat(balances().values().stream().reduce(BigDecimal.ZERO, BigDecimal::add)).isZero();
        }

        String all = send("GET", fill(BALANCES), null, owner).andReturn().getResponse().getContentAsString();
        List<Map<String, Object>> payments = JsonPath.read(all, "$.payments");
        assertThat(payments).isNotEmpty().hasSizeLessThan(people.size());
        for (Map<String, Object> suggested : payments) {
            User from = userWithId(suggested.get("fromUserId"));
            User to = userWithId(suggested.get("toUserId"));
            pay(to, from, to, suggested.get("amount").toString());
        }
        assertThat(balances().values()).allMatch(balance -> balance.signum() == 0);
    }

    // ---- Helpers ----

    /** Adds an expense and returns its address. */
    private String add(User author, String body) throws Exception {
        return fill(EXPENSES) + "/" + idOf(send("POST", fill(EXPENSES), body, author).andExpect(status().isCreated()));
    }

    /** Marks a payment as received and returns its address. */
    private String pay(User caller, User from, User to, String amount) throws Exception {
        return fill(SETTLEMENTS) + "/" + idOf(send("POST", fill(SETTLEMENTS), payment(from, to, amount), caller)
                .andExpect(status().isCreated()));
    }

    private static Object idOf(ResultActions result) throws Exception {
        return JsonPath.read(result.andReturn().getResponse().getContentAsString(), "$.id");
    }

    private User userWithId(Object id) {
        return List.of(owner, admin, member, target).stream()
                .filter(user -> user.getId().toString().equals(id.toString())).findFirst().orElseThrow();
    }

    private Map<String, BigDecimal> balances() throws Exception {
        String body = send("GET", fill(BALANCES), null, owner).andReturn().getResponse().getContentAsString();
        List<Map<String, Object>> people = JsonPath.read(body, "$.people");
        return people.stream().collect(Collectors.toMap(person -> (String) person.get("name"),
                person -> new BigDecimal(person.get("balance").toString())));
    }

    private void assertBalances(Map<String, String> expected) throws Exception {
        assertThat(balances()).usingRecursiveComparison()
                .withComparatorForType(BigDecimal::compareTo, BigDecimal.class)
                .isEqualTo(expected.entrySet().stream()
                        .collect(Collectors.toMap(Map.Entry::getKey, entry -> new BigDecimal(entry.getValue()))));
    }

    private void assertRefused(String field, String message, String body) throws Exception {
        send("POST", fill(EXPENSES), body, member).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors." + field).value(message));
    }

    private List<String> actions() {
        return activityLog.findAll().stream().map(ActivityLog::getAction).toList();
    }

    private static String json(String title, String amount, User payer, String splitType, String... shares) {
        return """
                {"title":"%s","amount":%s,"paidById":%d,"expenseDate":"2026-12-20","splitType":"%s","shares":[%s]}"""
                .formatted(title, amount, payer.getId(), splitType, String.join(",", shares));
    }

    private static String[] equal(User... people) {
        return Arrays.stream(people).map(user -> "{\"userId\":" + user.getId() + "}").toArray(String[]::new);
    }

    private static String share(User user, String value) {
        return "{\"userId\":%d,\"value\":%s}".formatted(user.getId(), value);
    }

    private static String payment(User from, User to, String amount) {
        return "{\"fromUserId\":%d,\"toUserId\":%d,\"amount\":%s}".formatted(from.getId(), to.getId(), amount);
    }
}
