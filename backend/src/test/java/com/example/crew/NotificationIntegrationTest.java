package com.example.crew;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.example.crew.entity.Notification;
import com.example.crew.entity.NotificationType;
import com.example.crew.entity.Rsvp;
import com.example.crew.entity.RsvpStatus;
import com.example.crew.entity.User;
import com.example.crew.repository.NotificationRepository;
import com.example.crew.repository.RsvpRepository;
import com.jayway.jsonpath.JsonPath;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.ResultActions;

/** Checks who is told what, and that nobody can read someone else's notifications. */
class NotificationIntegrationTest extends CommunityTestBase {

    @Autowired private NotificationRepository notifications;
    @Autowired private RsvpRepository rsvps;

    // ---- Who is told ----

    @Test
    void newEventsAndPollsGoToAllOtherMembers() throws Exception {
        String event = "{\"title\":\"Beach\",\"venue\":\"Marina\",\"eventDate\":\"2099-01-10T09:00:00Z\"}";
        int eventId = JsonPath.read(send("POST", fill("/api/communities/{id}/events"), event, admin)
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString(), "$.id");
        send("POST", fill("/api/communities/{id}/polls"), "{\"question\":\"When?\",\"options\":[\"Sat\",\"Sun\"],"
                + "\"multipleChoice\":false,\"anonymous\":true,\"deadline\":\"2099-01-10T09:00:00Z\"}", owner)
                .andExpect(status().isCreated());

        for (User person : List.of(member, target)) {
            assertThat(messages(person)).containsExactly("Owner created the poll \"When?\"",
                    "Admin created the event \"Beach\"");
        }
        assertThat(messages(owner)).containsExactly("Admin created the event \"Beach\"");
        assertThat(messages(admin)).containsExactly("Owner created the poll \"When?\"");
        assertThat(messages(outsider)).isEmpty();
        list(member, "").andExpect(jsonPath("$.items[1].type").value("EVENT"))
                .andExpect(jsonPath("$.items[1].targetId").value(eventId))
                .andExpect(jsonPath("$.items[1].communityName").value("Trekkers"))
                .andExpect(jsonPath("$.items[1].read").value(false));
    }

    @Test
    void eventChangesGoOnlyToPeopleWhoPlanToCome() throws Exception {
        answer(member, RsvpStatus.GOING);
        answer(target, RsvpStatus.MAYBE);
        answer(admin, RsvpStatus.NOT_GOING);
        answer(outsider, RsvpStatus.GOING); // like someone who has left the community since then
        // PostgreSQL keeps time a little less precisely than Java, so use the saved value like the website does
        String date = events.findById(event.getId()).orElseThrow().getEventDate().toString();

        change("New title", "Hill", date); // not worth a message
        assertThat(notifications.count()).isZero();
        change("Trek", "Lake", date);
        change("Trek", "Lake", "2099-01-10T09:00:00Z");
        change("Trek", "Hill", "2099-01-11T09:00:00Z");
        send("DELETE", fill("/api/communities/{id}/events/{event}"), null, owner).andExpect(status().isNoContent());

        for (User person : List.of(member, target)) {
            assertThat(messages(person)).containsExactly("Owner deleted the event \"Trek\"",
                    "Owner changed the date, time and venue of \"Trek\"",
                    "Owner changed the date and time of \"Trek\"", "Owner changed the venue of \"Trek\"");
        }
        assertThat(messages(admin)).isEmpty();
        assertThat(messages(outsider)).isEmpty();
        assertThat(notifications.count()).isEqualTo(8);
        list(member, "").andExpect(jsonPath("$.items[0].targetId").isEmpty()); // nothing left to open
    }

    @Test
    void expensesAndPaymentsGoToThePeopleInThem() throws Exception {
        String expense = fill("{\"title\":\"Tea\",\"amount\":60,\"paidById\":{owner},\"expenseDate\":\"2026-12-20\","
                + "\"splitType\":\"EQUAL\",\"shares\":[{\"userId\":{target}},{\"userId\":" + member.getId() + "}]}");
        send("POST", fill("/api/communities/{id}/expenses"), expense, member).andExpect(status().isCreated());

        assertThat(messages(owner)).containsExactly("Member added the expense \"Tea\" (₹60.00)"); // paid
        assertThat(messages(target)).containsExactly("Member added the expense \"Tea\" (₹60.00)"); // shares it
        assertThat(messages(member)).isEmpty(); // added it
        assertThat(messages(admin)).isEmpty(); // not involved

        int paymentId = JsonPath.read(send("POST", fill("/api/communities/{id}/settlements"),
                fill("{\"fromUserId\":{target},\"toUserId\":{owner},\"amount\":10}"), owner)
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString(), "$.id");
        send("DELETE", fill("/api/communities/{id}/settlements/") + paymentId, null, owner)
                .andExpect(status().isNoContent());

        assertThat(messages(target)).startsWith("Owner undid your payment of ₹10.00",
                "Owner marked your payment of ₹10.00 as received").hasSize(3);
        assertThat(messages(owner)).hasSize(1);
    }

    @Test
    void roleChangesGoToThatPersonOnly() throws Exception {
        for (String role : List.of("ADMIN", "ADMIN", "MEMBER")) { // the second one changes nothing
            send("PATCH", fill("/api/communities/{id}/members/{target}"), "{\"role\":\"" + role + "\"}", owner)
                    .andExpect(status().isOk());
        }
        assertThat(messages(target)).containsExactly("Owner made you a member", "Owner made you an admin");
        assertThat(notifications.count()).isEqualTo(2);
    }

    @Test
    void peopleWhoAreGoneKeepNothingFromInside() throws Exception {
        for (User person : List.of(member, target, admin)) {
            note(person, "Secret plan");
        }
        send("DELETE", fill("/api/communities/{id}/members/me"), null, member).andExpect(status().isNoContent());
        send("DELETE", fill("/api/communities/{id}/members/{target}"), null, owner).andExpect(status().isNoContent());

        assertThat(messages(member)).isEmpty();
        assertThat(messages(target)).containsExactly("Owner removed you from the community");
        list(target, "").andExpect(jsonPath("$.items[0].type").value("REMOVED"));
        assertThat(messages(admin)).containsExactly("Secret plan");
    }

    // ---- Reading them ----

    @Test
    void countsAndMarksOnlyMyOwn() throws Exception {
        Notification first = note(member, "One");
        note(member, "Two");
        Notification foreign = note(target, "Not yours");
        assertThat(unread(member)).isEqualTo(2);

        send("PUT", "/api/me/notifications/" + first.getId() + "/read", null, member)
                .andExpect(status().isNoContent());
        send("PUT", "/api/me/notifications/" + foreign.getId() + "/read", null, member)
                .andExpect(status().isNotFound());
        assertThat(unread(member)).isEqualTo(1);
        list(member, "?unread=true").andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.items[0].message").value("Two"));

        send("PUT", "/api/me/notifications/read-all", null, member).andExpect(status().isNoContent());
        assertThat(unread(member)).isZero();
        assertThat(messages(member)).hasSize(2); // read, not deleted
        assertThat(unread(target)).isEqualTo(1);
    }

    @Test
    void showsTwentyAtATimeWithoutGapsWhileReading() throws Exception {
        List<Notification> all = IntStream.rangeClosed(1, 25).mapToObj(i -> note(member, "Note " + i)).toList();
        String firstPage = list(member, "?unread=true").andExpect(jsonPath("$.items.length()").value(20))
                .andExpect(jsonPath("$.items[0].message").value("Note 25"))
                .andExpect(jsonPath("$.hasMore").value(true)).andReturn().getResponse().getContentAsString();
        int last = JsonPath.read(firstPage, "$.items[19].id");
        assertThat(last).isEqualTo(all.get(5).getId().intValue());

        send("PUT", "/api/me/notifications/" + all.get(24).getId() + "/read", null, member);

        list(member, "?unread=true&before=" + last).andExpect(jsonPath("$.items.length()").value(5))
                .andExpect(jsonPath("$.items[0].message").value("Note 5"))
                .andExpect(jsonPath("$.hasMore").value(false));
        list(member, "?before=abc").andExpect(status().isBadRequest());
    }

    // ---- Helpers ----

    private void answer(User person, RsvpStatus status) {
        rsvps.save(new Rsvp(event, person, status));
    }

    private void change(String title, String venue, String date) throws Exception {
        send("PUT", fill("/api/communities/{id}/events/{event}"),
                "{\"title\":\"%s\",\"venue\":\"%s\",\"eventDate\":\"%s\"}".formatted(title, venue, date), owner)
                .andExpect(status().isOk());
    }

    private Notification note(User person, String message) {
        return notifications.save(new Notification(person, community, NotificationType.EVENT, event.getId(), message));
    }

    private ResultActions list(User person, String filter) throws Exception {
        return send("GET", "/api/me/notifications" + filter, null, person);
    }

    /** My messages, the newest first. */
    private List<String> messages(User person) throws Exception {
        return JsonPath.read(list(person, "").andReturn().getResponse()
                .getContentAsString(StandardCharsets.UTF_8), "$.items[*].message");
    }

    private int unread(User person) throws Exception {
        return JsonPath.read(send("GET", "/api/me/notifications/unread-count", null, person)
                .andReturn().getResponse().getContentAsString(), "$.count");
    }
}
