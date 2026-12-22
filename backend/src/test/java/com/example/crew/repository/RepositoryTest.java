package com.example.crew.repository;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.example.crew.TestDatabaseConfig;
import com.example.crew.entity.ActivityLog;
import com.example.crew.entity.Community;
import com.example.crew.entity.CommunityMember;
import com.example.crew.entity.CommunityRole;
import com.example.crew.entity.Event;
import com.example.crew.entity.Poll;
import com.example.crew.entity.PollOption;
import com.example.crew.entity.PollVote;
import com.example.crew.entity.RefreshToken;
import com.example.crew.entity.Rsvp;
import com.example.crew.entity.RsvpStatus;
import com.example.crew.entity.User;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.boot.jpa.test.autoconfigure.TestEntityManager;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.PageRequest;

/** Checks the tables, their rules and the repositories. Every test is rolled back at the end. */
@DataJpaTest
@Import(TestDatabaseConfig.class)
class RepositoryTest {

    private static final Instant TOMORROW = Instant.now().plus(1, ChronoUnit.DAYS).truncatedTo(ChronoUnit.SECONDS);

    @Autowired private TestEntityManager entityManager;
    @Autowired private UserRepository users;
    @Autowired private RefreshTokenRepository refreshTokens;
    @Autowired private CommunityRepository communities;
    @Autowired private CommunityMemberRepository members;
    @Autowired private EventRepository events;
    @Autowired private RsvpRepository rsvps;
    @Autowired private PollRepository polls;
    @Autowired private PollVoteRepository votes;
    @Autowired private ActivityLogRepository activityLog;

    private User asha;
    private User ravi;
    private Community trekkers;

    @BeforeEach
    void createSampleData() {
        asha = users.saveAndFlush(new User("Asha", "Asha@Example.com", "hash-1"));
        ravi = users.saveAndFlush(new User("Ravi", "ravi@example.com", "hash-2"));
        trekkers = communities.saveAndFlush(new Community("Trekkers", "Weekend treks", "invite-1", asha));
        members.saveAndFlush(new CommunityMember(trekkers, asha, CommunityRole.OWNER));
    }

    // ---- Users and tokens ----

    @Test
    void savesUserWithLowercaseEmailAndDefaults() {
        entityManager.clear(); // forget cached objects, so the next line really reads the table

        User found = users.findByEmail("asha@example.com").orElseThrow();

        assertThat(found.getName()).isEqualTo("Asha");
        assertThat(found.isEmailVerified()).isFalse();
        assertThat(found.getCreatedAt()).isNotNull();
        assertThat(users.existsByEmail("nobody@example.com")).isFalse();
    }

    @Test
    void rejectsSameEmailInDifferentCapitals() {
        assertThatThrownBy(() -> users.saveAndFlush(new User("Copy", "ASHA@example.com", "hash-3")))
                .isInstanceOf(DataIntegrityViolationException.class)
                .hasMessageContaining("uq_users_email");
    }

    @Test
    void findsAndRevokesRefreshToken() {
        refreshTokens.saveAndFlush(new RefreshToken(asha, "token-hash", TOMORROW));
        refreshTokens.findByTokenHash("token-hash").orElseThrow().revoke();
        entityManager.flush();
        entityManager.clear();

        RefreshToken found = refreshTokens.findByTokenHash("token-hash").orElseThrow();

        assertThat(found.isRevoked()).isTrue();
        assertThat(found.getExpiresAt()).isEqualTo(TOMORROW);
    }

    // ---- Communities and members ----

    @Test
    void findsCommunityByInviteCodeAndMemberRole() {
        entityManager.clear();

        assertThat(communities.findByInviteCode("invite-1").orElseThrow().getName()).isEqualTo("Trekkers");
        assertThat(members.findByCommunityIdAndUserId(trekkers.getId(), asha.getId()).orElseThrow().getRole())
                .isEqualTo(CommunityRole.OWNER);
        assertThat(members.findByCommunityIdAndUserId(trekkers.getId(), ravi.getId())).isEmpty();
        assertThat(members.findByUserId(asha.getId()))
                .extracting(member -> member.getCommunity().getName()).containsExactly("Trekkers");
        assertThat(members.findByCommunityId(trekkers.getId()))
                .extracting(member -> member.getUser().getName()).containsExactly("Asha");
    }

    @Test
    void rejectsJoiningTheSameCommunityTwice() {
        assertThatThrownBy(() -> members.saveAndFlush(new CommunityMember(trekkers, asha, CommunityRole.MEMBER)))
                .isInstanceOf(DataIntegrityViolationException.class)
                .hasMessageContaining("uq_community_members_community_user");
    }

    @Test
    void rejectsSecondOwner() {
        assertThatThrownBy(() -> members.saveAndFlush(new CommunityMember(trekkers, ravi, CommunityRole.OWNER)))
                .isInstanceOf(DataIntegrityViolationException.class)
                .hasMessageContaining("uq_community_members_one_owner");
    }

    // ---- Events, RSVPs and activity ----

    @Test
    void listsEventsByDateWithExactBudget() {
        events.saveAndFlush(newEvent("Later", TOMORROW.plus(5, ChronoUnit.DAYS), null));
        events.saveAndFlush(newEvent("Sooner", TOMORROW, new BigDecimal("1500.50")));
        entityManager.clear();

        var found = events.findByCommunityIdOrderByEventDateAsc(trekkers.getId());

        assertThat(found).extracting(Event::getTitle).containsExactly("Sooner", "Later");
        assertThat(found.get(0).getBudget()).isEqualByComparingTo("1500.50");
        assertThat(found.get(1).getBudget()).isNull();
    }

    @Test
    void rejectsNegativeBudget() {
        assertThatThrownBy(() -> events.saveAndFlush(newEvent("Bad", TOMORROW, new BigDecimal("-1"))))
                .isInstanceOf(DataIntegrityViolationException.class)
                .hasMessageContaining("ck_events_budget_not_negative");
    }

    @Test
    void changesRsvpButRejectsSecondOne() {
        Event event = events.saveAndFlush(newEvent("Trek", TOMORROW, null));
        rsvps.saveAndFlush(new Rsvp(event, asha, RsvpStatus.MAYBE)).setStatus(RsvpStatus.GOING);
        entityManager.flush();
        entityManager.clear();

        assertThat(rsvps.findByEventIdAndUserId(event.getId(), asha.getId()).orElseThrow().getStatus())
                .isEqualTo(RsvpStatus.GOING);
        assertThat(rsvps.findByEventId(event.getId())).hasSize(1);
        assertThatThrownBy(() -> rsvps.saveAndFlush(new Rsvp(event, asha, RsvpStatus.NOT_GOING)))
                .isInstanceOf(DataIntegrityViolationException.class)
                .hasMessageContaining("uq_rsvps_event_user");
    }

    // ---- Polls ----

    @Test
    void keepsOptionsInOrderAndRejectsWrongVotes() {
        Poll trip = polls.saveAndFlush(newPoll("Trip?"));
        Poll food = polls.saveAndFlush(newPoll("Food?"));
        entityManager.clear();
        assertThat(polls.findById(trip.getId()).orElseThrow().getOptions()).extracting(PollOption::getLabel)
                .containsExactly("B", "A");

        assertThatThrownBy(() -> votes.saveAndFlush(new PollVote(trip, food.getOptions().getFirst(), ravi)))
                .isInstanceOf(DataIntegrityViolationException.class)
                .hasMessageContaining("fk_poll_votes_option");
    }

    @Test
    void rejectsTheSameChoiceTwice() {
        Poll trip = polls.saveAndFlush(newPoll("Trip?"));
        votes.saveAndFlush(new PollVote(trip, trip.getOptions().getFirst(), ravi));

        assertThatThrownBy(() -> votes.saveAndFlush(new PollVote(trip, trip.getOptions().getFirst(), ravi)))
                .isInstanceOf(DataIntegrityViolationException.class)
                .hasMessageContaining("uq_poll_votes_option_user");
    }

    private Poll newPoll(String question) {
        return new Poll(trekkers, asha, question, List.of("B", "A"), false, false, TOMORROW);
    }

    @Test
    void showsNewestActivityFirstAndLimitsRows() {
        activityLog.saveAndFlush(new ActivityLog(trekkers, asha, "first"));
        activityLog.saveAndFlush(new ActivityLog(trekkers, asha, "second"));
        activityLog.saveAndFlush(new ActivityLog(trekkers, asha, "third"));

        assertThat(activityLog.findByCommunityIdOrderByCreatedAtDescIdDesc(trekkers.getId(), PageRequest.of(0, 2)))
                .extracting(ActivityLog::getAction).containsExactly("third", "second");
    }

    @Test
    void deletingCommunityDeletesEverythingInsideButKeepsUsers() {
        Event event = events.saveAndFlush(newEvent("Trek", TOMORROW, null));
        rsvps.saveAndFlush(new Rsvp(event, asha, RsvpStatus.GOING));
        activityLog.saveAndFlush(new ActivityLog(trekkers, asha, "created the event"));
        entityManager.clear();

        communities.deleteById(trekkers.getId());
        communities.flush();
        entityManager.clear();

        assertThat(members.count()).isZero();
        assertThat(events.count()).isZero();
        assertThat(rsvps.count()).isZero();
        assertThat(activityLog.count()).isZero();
        assertThat(users.count()).isEqualTo(2);
    }

    private Event newEvent(String title, Instant date, BigDecimal budget) {
        return new Event(trekkers, asha, title, null, "Hill base camp", date, budget);
    }
}
