package com.example.crew;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.empty;
import static org.hamcrest.Matchers.everyItem;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.example.crew.entity.ActivityLog;
import com.example.crew.entity.Community;
import com.example.crew.entity.CommunityMember;
import com.example.crew.entity.CommunityRole;
import com.example.crew.entity.Poll;
import com.example.crew.entity.PollVote;
import com.example.crew.entity.User;
import com.example.crew.repository.PollVoteRepository;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.ResultActions;

/** Tests polls, votes and the promise that anonymous votes stay secret. */
class PollIntegrationTest extends CommunityTestBase {

    private static final String POLLS = "/api/communities/{id}/polls";

    @Autowired private PollVoteRepository votes;

    // ---- Create and edit ----

    @Test
    void createsPollAndRecordsIt() throws Exception {
        send("POST", fill(POLLS), json("  When? ", "[\" Sat \",\"Sun\"]", true, true, "2099-01-10T09:00:00+05:30"), admin)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.question").value("When?"))
                .andExpect(jsonPath("$.options[*].label", contains("Sat", "Sun")))
                .andExpect(jsonPath("$.options[*].votes", contains(0, 0)))
                .andExpect(jsonPath("$.multipleChoice").value(true))
                .andExpect(jsonPath("$.anonymous").value(true))
                .andExpect(jsonPath("$.deadline").value("2099-01-10T03:30:00Z")) // 09:00 in India
                .andExpect(jsonPath("$.createdBy").value("Admin"))
                .andExpect(jsonPath("$.voterCount").value(0))
                .andExpect(jsonPath("$.myOptionIds", empty()));
        assertThat(actions()).containsExactly("created the poll \"When?\"");
    }

    @Test
    void rejectsBadPollInput() throws Exception {
        send("POST", fill(POLLS), "{\"question\":\" \",\"options\":[\"One\"]}", owner)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.question").value("Question is required"))
                .andExpect(jsonPath("$.fieldErrors.options").value("Give 2 to 10 options"))
                .andExpect(jsonPath("$.fieldErrors.multipleChoice").value("Choose single or multiple choice"))
                .andExpect(jsonPath("$.fieldErrors.anonymous").value("Choose anonymous or named"))
                .andExpect(jsonPath("$.fieldErrors.deadline").value("Deadline is required"));
        send("POST", fill(POLLS), json("Q", "[\"A\",\"\"]", false, false, "2099-01-01T00:00:00Z"), owner)
                .andExpect(status().isBadRequest());
        send("POST", fill(POLLS), json("Q", "[\"A\",null]", false, false, "2099-01-01T00:00:00Z"), owner)
                .andExpect(status().isBadRequest());
        send("POST", fill(POLLS), json("Q", "[\"Goa\",\" goa\"]", false, false, "2099-01-01T00:00:00Z"), owner)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.options").value("Each option must be different"));
        send("POST", fill(POLLS), json("Q", "[\"A\",\"B\"]", false, false, "2020-01-01T00:00:00Z"), owner)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.deadline").value("Choose a date and time in the future"));
        assertThat(polls.count()).isEqualTo(1);
    }

    @Test
    void editsEverythingWhileNobodyHasVoted() throws Exception {
        send("PUT", path(poll), json("New?", "[\"A\",\"B\",\"C\",\"D\"]", true, true, "2099-01-01T00:00:00Z"), admin)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.options[*].label", contains("A", "B", "C", "D")))
                .andExpect(jsonPath("$.multipleChoice").value(true));
        send("PUT", path(poll), json("New?", "[\"B\",\"A\"]", true, true, "2099-01-01T00:00:00Z"), admin)
                .andExpect(status().isOk());

        send("GET", path(poll), null, member)
                .andExpect(jsonPath("$.question").value("New?"))
                .andExpect(jsonPath("$.anonymous").value(true))
                .andExpect(jsonPath("$.options[*].label", contains("B", "A")));
        assertThat(actions()).containsOnly("edited the poll \"New?\"");
    }

    @Test
    void afterTheFirstVoteOnlyTheDeadlineCanChange() throws Exception {
        Poll secret = polls.save(newPoll(community, "Secret?", false, true, 1));
        vote(secret, target, 0).andExpect(status().isOk());
        String same = "[\"Goa\",\"Ooty\",\"Coorg\"]";
        String later = "2099-01-01T00:00:00Z";

        for (String change : List.of(
                json("Other?", same, false, true, later),
                json("Secret?", "[\"Pune\",\"Ooty\",\"Coorg\"]", false, true, later),
                json("Secret?", "[\"Goa\",\"Ooty\"]", false, true, later),
                json("Secret?", same, true, true, later),
                json("Secret?", same, false, false, later))) { // nobody can switch the secrecy off
            assertThat(message(send("PUT", path(secret), change, owner).andExpect(status().isConflict())))
                    .isEqualTo("People have already voted, so only the deadline can be changed");
        }
        send("PUT", path(secret), json("Secret?", same, false, true, later), owner)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.deadline").value(later))
                .andExpect(jsonPath("$.options[*].votes", contains(1, 0, 0)));
    }

    @Test
    void newDeadlineReopensClosedPoll() throws Exception {
        Poll closed = polls.save(newPoll(community, "Old?", false, false, -1));
        String same = "[\"Goa\",\"Ooty\",\"Coorg\"]";

        send("PUT", path(closed), json("Old?", same, false, false, "2020-01-01T00:00:00Z"), owner)
                .andExpect(status().isBadRequest());
        send("PUT", path(closed), json("Old?", same, false, false, closed.getDeadline().toString()), owner)
                .andExpect(status().isOk()); // nothing changed, so nothing is recorded
        assertThat(actions()).isEmpty();
        send("PUT", path(closed), json("Old?", same, false, false, "2099-01-01T00:00:00Z"), owner)
                .andExpect(status().isOk());

        assertThat(actions()).containsExactly("reopened the poll \"Old?\"");
        vote(closed, member, 0).andExpect(status().isOk());
    }

    @Test
    void deletingPollAlsoDeletesItsVotes() throws Exception {
        vote(poll, member, 0).andExpect(status().isOk());
        send("DELETE", path(poll), null, admin).andExpect(status().isNoContent());

        assertThat(votes.count()).isZero();
        assertThat(actions()).containsExactly("deleted the poll \"Where to?\"");
        send("GET", path(poll), null, member).andExpect(status().isNotFound());
        vote(poll, member, 0).andExpect(status().isNotFound());
    }

    // ---- Vote ----

    @Test
    void namedPollShowsVotersAndCountsOnlyTheLastVote() throws Exception {
        vote(poll, member, 0).andExpect(status().isOk());
        vote(poll, target, 0).andExpect(status().isOk());
        vote(poll, member, 1) // changes the vote from Goa to Ooty
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.options[*].votes", contains(1, 1, 0)))
                .andExpect(jsonPath("$.voterCount").value(2))
                .andExpect(jsonPath("$.myOptionIds", contains(option(poll, 1).intValue())));

        send("GET", path(poll), null, admin)
                .andExpect(jsonPath("$.options[0].voters[*].name", contains("Target")))
                .andExpect(jsonPath("$.options[1].voters[*].name", contains("Member")))
                .andExpect(jsonPath("$.options[2].voters", empty()))
                .andExpect(jsonPath("$.myOptionIds", empty()));
        assertThat(actions()).as("votes stay out of the activity feed").isEmpty();
    }

    @Test
    void multipleChoiceCountsPeopleNotTicks() throws Exception {
        Poll many = polls.save(newPoll(community, "Food?", true, false, 1));
        vote(many, member, 0, 1, 2).andExpect(status().isOk());
        vote(many, target, 0).andExpect(status().isOk());
        vote(many, member, 1, 0) // keeps two and takes one back
                .andExpect(jsonPath("$.options[*].votes", contains(2, 1, 0)))
                .andExpect(jsonPath("$.voterCount").value(2));
        assertThat(votes.count()).isEqualTo(3);
    }

    @Test
    void rejectsWrongVotes() throws Exception {
        Poll other = polls.save(newPoll(community, "Other?", false, false, 1));
        vote(poll, member, 0, 1)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.optionIds").value("Choose only one option"));
        send("PUT", path(poll) + "/vote", "{\"optionIds\":[" + option(other, 0) + "]}", member)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.optionIds").value("Choose options of this poll"));
        for (String body : List.of("{}", "{\"optionIds\":[]}", "{\"optionIds\":[null]}", "{\"optionIds\":\"x\"}")) {
            send("PUT", path(poll) + "/vote", body, member).andExpect(status().isBadRequest());
        }
        assertThat(votes.count()).isZero();
    }

    @Test
    void closedPollShowsResultsButTakesNoVotes() throws Exception {
        Poll closed = polls.save(newPoll(community, "Old?", false, false, -1));
        votes.save(new PollVote(closed, closed.getOptions().getFirst(), target));

        assertThat(message(vote(closed, member, 0).andExpect(status().isConflict())))
                .isEqualTo("This poll is closed");
        send("GET", path(closed), null, member).andExpect(jsonPath("$.options[*].votes", contains(1, 0, 0)));
    }

    @Test
    void anonymousPollNeverShowsWhoVoted() throws Exception {
        Poll secret = polls.save(newPoll(community, "Secret?", true, true, 1));
        vote(poll, target, 0).andExpect(status().isOk()); // named, to prove that the search below works
        assertThat(body(send("GET", path(poll), null, owner))).contains("Target");
        send("DELETE", path(poll), null, owner).andExpect(status().isNoContent());

        List<String> replies = new ArrayList<>();
        replies.add(body(vote(secret, target, 0, 2)));
        replies.add(body(vote(secret, member, 0)));
        for (User reader : List.of(owner, admin, member, target)) {
            replies.add(body(send("GET", path(secret), null, reader)));
            replies.add(body(send("GET", fill(POLLS), null, reader)));
            replies.add(body(send("GET", "/api/me/polls", null, reader)));
            replies.add(body(send("GET", fill("/api/communities/{id}/activity"), null, reader)));
        }
        replies.add(body(send("PUT", path(secret), json("Secret?", "[\"Goa\",\"Ooty\",\"Coorg\"]", true, true,
                "2099-01-01T00:00:00Z"), owner)));

        assertThat(replies).hasSize(19).allSatisfy(reply ->
                assertThat(reply).isNotBlank().doesNotContain("Target", "\"Member\"", "userId"));
        send("GET", path(secret), null, target) // but I can see my own vote
                .andExpect(jsonPath("$.options[*].votes", contains(2, 0, 1)))
                .andExpect(jsonPath("$.options[*].voters", everyItem(nullValue())))
                .andExpect(jsonPath("$.myOptionIds", contains(option(secret, 0).intValue(),
                        option(secret, 2).intValue())));
    }

    /** Without the lock in PollRepository, two quick clicks could save two votes. */
    @ParameterizedTest
    @CsvSource({"first vote", "changed vote"})
    void twoVotesAtTheSameMomentLeaveOnlyOne(String when) throws Exception {
        try (var threads = Executors.newFixedThreadPool(6)) {
            for (int round = 0; round < 5; round++) {
                votes.deleteAll();
                if (when.equals("changed vote")) {
                    vote(poll, member, 2);
                }
                List<Callable<Integer>> clicks = new ArrayList<>();
                for (int i = 0; i < 6; i++) {
                    int choice = i % 2;
                    clicks.add(() -> vote(poll, member, choice).andReturn().getResponse().getStatus());
                }
                for (Future<Integer> answer : threads.invokeAll(clicks)) {
                    assertThat(answer.get()).isEqualTo(200);
                }
                assertThat(votes.findByPollId(poll.getId())).hasSize(1);
            }
        }
    }

    // ---- Lists and membership ----

    @Test
    void myPollsContainOnlyPollsOfMyCommunities() throws Exception {
        Community secret = communities.save(new Community("Secret", null, "invite-3", outsider));
        members.save(new CommunityMember(secret, outsider, CommunityRole.OWNER));
        polls.save(newPoll(secret, "Hidden?", false, false, 1));
        polls.save(newPoll(community, "Newest?", false, false, 2));
        vote(poll, member, 1).andExpect(status().isOk());

        send("GET", "/api/me/polls", null, member)
                .andExpect(jsonPath("$[*].question", contains("Newest?", "Where to?")))
                .andExpect(jsonPath("$[*].communityName", contains("Trekkers", "Trekkers")))
                .andExpect(jsonPath("$[1].options[*].votes", contains(0, 1, 0)))
                .andExpect(jsonPath("$[1].myOptionIds", contains(option(poll, 1).intValue())));
        send("GET", fill(POLLS), null, admin)
                .andExpect(jsonPath("$[*].question", contains("Newest?", "Where to?")))
                .andExpect(jsonPath("$[1].voterCount").value(1))
                .andExpect(jsonPath("$[1].myOptionIds", empty()));
        send("GET", "/api/me/polls", null, outsider).andExpect(jsonPath("$[*].question", contains("Hidden?")));
        send("GET", "/api/me/polls", null, newUser("Nobody")).andExpect(jsonPath("$", empty()));
    }

    @Test
    void pollOfAnotherCommunityIsNotFound() throws Exception {
        Community other = communities.save(new Community("Other", null, "invite-2", outsider));
        members.save(new CommunityMember(other, outsider, CommunityRole.OWNER));
        String path = "/api/communities/" + other.getId() + "/polls/" + poll.getId();

        send("GET", path, null, outsider).andExpect(status().isNotFound());
        send("PUT", path, json("Q", "[\"A\",\"B\"]", false, false, "2099-01-01T00:00:00Z"), outsider)
                .andExpect(status().isNotFound());
        send("PUT", path + "/vote", "{\"optionIds\":[" + option(poll, 0) + "]}", outsider)
                .andExpect(status().isNotFound());
        send("DELETE", path, null, outsider).andExpect(status().isNotFound());
        assertThat(polls.existsById(poll.getId())).isTrue();
    }

    @ParameterizedTest
    @ValueSource(strings = {"leaves", "is removed"})
    void leavingRemovesOnlyMyVotesInOpenPolls(String how) throws Exception {
        Poll closed = polls.save(newPoll(community, "Old?", false, false, -1));
        votes.save(new PollVote(closed, closed.getOptions().getFirst(), target));
        vote(poll, target, 0).andExpect(status().isOk());
        vote(poll, member, 0).andExpect(status().isOk());

        boolean leaves = how.equals("leaves");
        send("DELETE", fill("/api/communities/{id}/members/" + (leaves ? "me" : "{target}")), null,
                leaves ? target : admin).andExpect(status().isNoContent());

        send("GET", path(poll), null, owner).andExpect(jsonPath("$.options[*].votes", contains(1, 0, 0)));
        send("GET", path(closed), null, owner).andExpect(jsonPath("$.options[*].votes", contains(1, 0, 0)));
    }

    // ---- Helpers ----

    private String path(Poll which) {
        return fill(POLLS) + "/" + which.getId();
    }

    private static Long option(Poll which, int position) {
        return which.getOptions().get(position).getId();
    }

    /** Votes for the options at these positions: 0 is Goa, 1 is Ooty, 2 is Coorg. */
    private ResultActions vote(Poll which, User voter, int... positions) throws Exception {
        List<Long> ids = new ArrayList<>();
        for (int position : positions) {
            ids.add(option(which, position));
        }
        return send("PUT", path(which) + "/vote", "{\"optionIds\":" + ids + "}", voter);
    }

    private List<String> actions() {
        return activityLog.findAll().stream().map(ActivityLog::getAction).toList();
    }

    private static String body(ResultActions result) throws Exception {
        return result.andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
    }

    private static String json(String question, String options, boolean multiple, boolean anonymous, String deadline) {
        return "{\"question\":\"%s\",\"options\":%s,\"multipleChoice\":%s,\"anonymous\":%s,\"deadline\":\"%s\"}"
                .formatted(question, options, multiple, anonymous, deadline);
    }
}
