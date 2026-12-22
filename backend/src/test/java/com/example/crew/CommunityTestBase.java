package com.example.crew;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;

import com.example.crew.entity.Community;
import com.example.crew.entity.CommunityMember;
import com.example.crew.entity.CommunityRole;
import com.example.crew.entity.Event;
import com.example.crew.entity.Poll;
import com.example.crew.entity.User;
import com.example.crew.repository.ActivityLogRepository;
import com.example.crew.repository.CommunityMemberRepository;
import com.example.crew.repository.CommunityRepository;
import com.example.crew.repository.EventRepository;
import com.example.crew.repository.PollRepository;
import com.example.crew.repository.UserRepository;
import com.example.crew.service.TokenService;
import com.jayway.jsonpath.JsonPath;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/** Shared people, community and helpers for all tests that need roles. */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestDatabaseConfig.class)
abstract class CommunityTestBase {

    @Autowired protected MockMvc mockMvc;
    @Autowired protected TokenService tokenService;
    @Autowired protected UserRepository users;
    @Autowired protected CommunityRepository communities;
    @Autowired protected CommunityMemberRepository members;
    @Autowired protected EventRepository events;
    @Autowired protected PollRepository polls;
    @Autowired protected ActivityLogRepository activityLog;

    protected User owner;
    protected User admin;
    protected User member;
    protected User target; // a second normal member, used as the person who is removed or promoted
    protected User outsider;
    protected Community community;
    protected Event event; // starts tomorrow
    protected Poll poll; // named, single choice, closes tomorrow

    @BeforeEach
    void createSampleData() {
        deleteData();
        owner = newUser("Owner");
        admin = newUser("Admin");
        member = newUser("Member");
        target = newUser("Target");
        outsider = newUser("Outsider");
        community = communities.save(new Community("Trekkers", "Weekend treks", "invite-1", owner));
        members.save(new CommunityMember(community, owner, CommunityRole.OWNER));
        members.save(new CommunityMember(community, admin, CommunityRole.ADMIN));
        members.save(new CommunityMember(community, member, CommunityRole.MEMBER));
        members.save(new CommunityMember(community, target, CommunityRole.MEMBER));
        event = events.save(newEvent(community, "Trek", 1));
        poll = polls.save(newPoll(community, "Where to?", false, false, 1));
    }

    @AfterEach
    void deleteData() {
        communities.deleteAllInBatch(); // everything inside is deleted with it
        users.deleteAllInBatch();
    }

    protected User newUser(String name) {
        return users.save(new User(name, name + "@example.com", "hash"));
    }

    protected Event newEvent(Community where, String title, int daysFromNow) {
        return new Event(where, owner, title, null, "Hill", Instant.now().plus(daysFromNow, ChronoUnit.DAYS),
                new BigDecimal("100"));
    }

    /** A poll with the options Goa, Ooty and Coorg. */
    protected Poll newPoll(Community where, String question, boolean multiple, boolean anonymous, int daysFromNow) {
        return new Poll(where, owner, question, List.of("Goa", "Ooty", "Coorg"), multiple, anonymous,
                Instant.now().plus(daysFromNow, ChronoUnit.DAYS).truncatedTo(ChronoUnit.SECONDS));
    }

    /** Replaces names like {id} and {target} with real ids. */
    protected String fill(String text) {
        return text == null ? null : text.replace("{id}", community.getId().toString())
                .replace("{owner}", owner.getId().toString())
                .replace("{admin}", admin.getId().toString())
                .replace("{target}", target.getId().toString())
                .replace("{outsider}", outsider.getId().toString())
                .replace("{event}", event.getId().toString())
                .replace("{poll}", poll.getId().toString())
                .replace("{option}", poll.getOptions().getFirst().getId().toString());
    }

    /** Sends a request as the given user. Null means not logged in. */
    protected ResultActions send(String method, String path, String body, User caller) throws Exception {
        var builder = request(HttpMethod.valueOf(method), path);
        if (body != null) {
            builder.contentType(MediaType.APPLICATION_JSON).content(body);
        }
        if (caller != null) {
            builder.header("Authorization", "Bearer " + tokenFor(caller));
        }
        return mockMvc.perform(builder);
    }

    protected String tokenFor(User user) {
        return tokenService.createAccessToken(user).accessToken();
    }

    protected static String message(ResultActions result) throws Exception {
        return JsonPath.read(result.andReturn().getResponse().getContentAsString(), "$.message");
    }
}
