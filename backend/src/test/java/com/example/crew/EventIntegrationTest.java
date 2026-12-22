package com.example.crew;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.example.crew.entity.ActivityLog;
import com.example.crew.entity.Community;
import com.example.crew.entity.CommunityMember;
import com.example.crew.entity.CommunityRole;
import com.example.crew.entity.Event;
import com.example.crew.entity.Rsvp;
import com.example.crew.entity.RsvpStatus;
import com.example.crew.entity.User;
import com.example.crew.repository.RsvpRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.ResultActions;

/** Tests events, RSVPs and the activity feed with every role. */
class EventIntegrationTest extends CommunityTestBase {

    private static final String EVENTS = "/api/communities/{id}/events";
    private static final String EVENT = EVENTS + "/{event}";
    private static final String GOOD_EVENT = """
            {"title":"Beach day","venue":"Marina","eventDate":"2099-01-10T09:00:00+05:30","budget":1500.50}""";

    @Autowired private RsvpRepository rsvps;

    private Event pastEvent; // yesterday

    @BeforeEach
    @Override
    void createSampleData() {
        super.createSampleData();
        pastEvent = events.save(newEvent(community, "Old trek", -1));
    }

    // ---- Dashboard ----

    @Test
    void dashboardShowsOnlyFutureEventsOfMyCommunitiesWithMyAnswer() throws Exception {
        Community other = communities.save(new Community("Readers", null, "invite-2", member));
        members.save(new CommunityMember(other, member, CommunityRole.OWNER));
        events.save(newEvent(other, "Book night", 3));
        Community secret = communities.save(new Community("Secret", null, "invite-3", outsider));
        members.save(new CommunityMember(secret, outsider, CommunityRole.OWNER));
        events.save(newEvent(secret, "Hidden", 2));
        rsvps.save(new Rsvp(event, member, RsvpStatus.MAYBE));
        rsvps.save(new Rsvp(event, admin, RsvpStatus.GOING)); // another person's answer must not appear

        send("GET", "/api/me/events", null, member)
                .andExpect(jsonPath("$[*].title", contains("Trek", "Book night")))
                .andExpect(jsonPath("$[*].communityName", contains("Trekkers", "Readers")))
                .andExpect(jsonPath("$[0].myRsvp").value("MAYBE"))
                .andExpect(jsonPath("$[1].myRsvp").isEmpty());
        send("GET", "/api/me/events", null, outsider).andExpect(jsonPath("$[*].title", contains("Hidden")));
    }

    // ---- Events ----

    @Test
    void createsEventAndConvertsTimeZone() throws Exception {
        send("POST", fill(EVENTS), GOOD_EVENT, admin)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.title").value("Beach day"))
                .andExpect(jsonPath("$.eventDate").value("2099-01-10T03:30:00Z")) // 09:00 in India
                .andExpect(jsonPath("$.budget").value(1500.50))
                .andExpect(jsonPath("$.createdBy").value("Admin"))
                .andExpect(jsonPath("$.rsvpCounts.going").value(0))
                .andExpect(jsonPath("$.myRsvp").isEmpty());
    }

    @Test
    void rejectsBadEventInput() throws Exception {
        send("POST", fill(EVENTS), "{\"title\":\"\",\"venue\":\" \",\"budget\":-5}", owner)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.title").value("Title is required"))
                .andExpect(jsonPath("$.fieldErrors.venue").value("Venue is required"))
                .andExpect(jsonPath("$.fieldErrors.eventDate").value("Date and time are required"))
                .andExpect(jsonPath("$.fieldErrors.budget").value("Budget cannot be negative"));
        send("POST", fill(EVENTS), eventJson("Late", "2020-01-01T00:00:00Z"), owner)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.eventDate").value("Choose a date and time in the future"));
        // Without a time zone we cannot know the real moment
        send("POST", fill(EVENTS), eventJson("No zone", "2099-01-01T00:00:00"), owner)
                .andExpect(status().isBadRequest());
        assertThat(events.count()).isEqualTo(2);
    }

    @Test
    void fixesTextOfPastEventButNotToAnotherPastDate() throws Exception {
        String path = fill(EVENTS) + "/" + pastEvent.getId();
        String sameDate = events.findById(pastEvent.getId()).orElseThrow().getEventDate().toString();

        send("PUT", path, eventJson("Fixed title", sameDate), owner)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Fixed title"))
                .andExpect(jsonPath("$.budget").isEmpty());
        send("PUT", path, eventJson("Fixed title", "2020-01-01T00:00:00Z"), owner)
                .andExpect(status().isBadRequest());
    }

    @Test
    void eventOfAnotherCommunityIsNotFound() throws Exception {
        Community other = communities.save(new Community("Other", null, "invite-2", outsider));
        members.save(new CommunityMember(other, outsider, CommunityRole.OWNER));
        String path = "/api/communities/" + other.getId() + "/events/" + event.getId();

        send("GET", path, null, outsider).andExpect(status().isNotFound());
        send("PUT", path, GOOD_EVENT, outsider).andExpect(status().isNotFound());
        send("DELETE", path, null, outsider).andExpect(status().isNotFound());
        send("PUT", path + "/rsvp", "{\"status\":\"GOING\"}", outsider).andExpect(status().isNotFound());
        send("GET", path + "/rsvps", null, outsider).andExpect(status().isNotFound());
        assertThat(events.existsById(event.getId())).isTrue();
    }

    @Test
    void deletingAnEventDeletesItsRsvps() throws Exception {
        rsvps.save(new Rsvp(event, member, RsvpStatus.GOING));

        send("DELETE", fill(EVENT), null, admin).andExpect(status().isNoContent());

        assertThat(rsvps.count()).isZero();
        send("GET", fill(EVENT), null, admin).andExpect(status().isNotFound());
    }

    // ---- RSVPs ----

    @Test
    void countsAnswersAndLetsPeopleChangeThem() throws Exception {
        answer(owner, "GOING").andExpect(jsonPath("$.rsvpCounts.going").value(1));
        answer(member, "GOING").andExpect(jsonPath("$.rsvpCounts.going").value(2));
        answer(member, "MAYBE")
                .andExpect(jsonPath("$.rsvpCounts.going").value(1))
                .andExpect(jsonPath("$.rsvpCounts.maybe").value(1))
                .andExpect(jsonPath("$.myRsvp").value("MAYBE"));
        answer(member, "MAYBE").andExpect(status().isOk()); // same answer again

        send("GET", fill(EVENTS), null, owner)
                .andExpect(jsonPath("$[*].title", contains("Old trek", "Trek")))
                .andExpect(jsonPath("$[1].rsvpCounts.going").value(1))
                .andExpect(jsonPath("$[1].rsvpCounts.maybe").value(1))
                .andExpect(jsonPath("$[1].myRsvp").value("GOING"))
                .andExpect(jsonPath("$[0].myRsvp").isEmpty());
        send("GET", fill(EVENT) + "/rsvps", null, admin)
                .andExpect(jsonPath("$[*].name", contains("Owner", "Member")))
                .andExpect(jsonPath("$[*].status", contains("GOING", "MAYBE")));
        // The repeated answer was not logged
        assertThat(activityLog.findAll()).extracting(ActivityLog::getAction).containsExactlyInAnyOrder(
                "is going to \"Trek\"", "is going to \"Trek\"", "may go to \"Trek\"");
    }

    @Test
    void closesRsvpWhenTheEventHasStarted() throws Exception {
        send("PUT", fill(EVENTS) + "/" + pastEvent.getId() + "/rsvp", "{\"status\":\"GOING\"}", member)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("This event has already started"));
    }

    @Test
    void rejectsUnknownOrMissingAnswer() throws Exception {
        answer(member, "PERHAPS").andExpect(status().isBadRequest());
        send("PUT", fill(EVENT) + "/rsvp", "{}", member)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.status").value("Answer is required"));
    }

    @ParameterizedTest
    @ValueSource(strings = {"leaves", "is removed"})
    void leavingRemovesOnlyMyUpcomingAnswers(String how) throws Exception {
        rsvps.save(new Rsvp(event, target, RsvpStatus.GOING));
        rsvps.save(new Rsvp(event, member, RsvpStatus.GOING));
        rsvps.save(new Rsvp(pastEvent, target, RsvpStatus.GOING));

        boolean leaves = how.equals("leaves");
        send("DELETE", fill("/api/communities/{id}/members/" + (leaves ? "me" : "{target}")), null,
                leaves ? target : admin).andExpect(status().isNoContent());

        assertThat(rsvps.findByEventIdAndUserId(event.getId(), target.getId())).isEmpty();
        assertThat(rsvps.findByEventIdAndUserId(event.getId(), member.getId())).isPresent();
        assertThat(rsvps.findByEventIdAndUserId(pastEvent.getId(), target.getId())).isPresent();
    }

    // ---- Activity feed ----

    @Test
    void feedShowsNewestFirstInPagesOfTwenty() throws Exception {
        for (int i = 1; i <= 21; i++) {
            activityLog.save(new ActivityLog(community, member, "did thing " + i));
        }
        String feed = fill("/api/communities/{id}/activity");

        send("GET", feed, null, member)
                .andExpect(jsonPath("$.items", hasSize(20)))
                .andExpect(jsonPath("$.items[0].userName").value("Member"))
                .andExpect(jsonPath("$.items[0].action").value("did thing 21"))
                .andExpect(jsonPath("$.hasMore").value(true));
        send("GET", feed + "?page=1", null, member)
                .andExpect(jsonPath("$.items[*].action", contains("did thing 1")))
                .andExpect(jsonPath("$.hasMore").value(false));
        send("GET", feed + "?page=-1", null, member).andExpect(status().isBadRequest());
    }

    @Test
    void feedRecordsEventChanges() throws Exception {
        send("POST", fill(EVENTS), GOOD_EVENT, owner);
        send("PUT", fill(EVENT), eventJson("Big trek", "2099-02-01T00:00:00Z"), admin);
        send("DELETE", fill(EVENT), null, admin);

        send("GET", fill("/api/communities/{id}/activity"), null, member)
                .andExpect(jsonPath("$.items[*].action", contains("deleted the event \"Big trek\"",
                        "edited the event \"Big trek\"", "created the event \"Beach day\"")));
    }

    // ---- Helpers ----

    private ResultActions answer(User user, String status) throws Exception {
        return send("PUT", fill(EVENT) + "/rsvp", "{\"status\":\"" + status + "\"}", user);
    }

    private static String eventJson(String title, String date) {
        return "{\"title\":\"%s\",\"venue\":\"Hill\",\"eventDate\":\"%s\"}".formatted(title, date);
    }
}
