package com.example.crew;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;

import com.example.crew.entity.Community;
import com.example.crew.entity.CommunityMember;
import com.example.crew.entity.CommunityRole;
import com.example.crew.entity.User;
import com.example.crew.repository.ActivityLogRepository;
import com.example.crew.repository.CommunityMemberRepository;
import com.example.crew.repository.CommunityRepository;
import com.example.crew.repository.UserRepository;
import com.example.crew.service.TokenService;
import com.jayway.jsonpath.JsonPath;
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
    @Autowired protected ActivityLogRepository activityLog;

    protected User owner;
    protected User admin;
    protected User member;
    protected User target; // a second normal member, used as the person who is removed or promoted
    protected User outsider;
    protected Community community;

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
    }

    @AfterEach
    void deleteData() {
        communities.deleteAllInBatch(); // everything inside is deleted with it
        users.deleteAllInBatch();
    }

    /** Sends one request as every role and compares the status codes. Without a login it must be 401. */
    protected void checkRoles(String method, String path, String body, int asOwner, int asAdmin, int asMember,
            int asOutsider) throws Exception {
        String[] names = {"owner", "admin", "member", "outsider", "nobody"};
        int[] expected = {asOwner, asAdmin, asMember, asOutsider, 401};
        for (int i = 0; i < names.length; i++) {
            createSampleData(); // fresh data, because the last request may have deleted something
            User caller = new User[] {owner, admin, member, outsider, null}[i];
            int status = send(method, fill(path), body, caller).andReturn().getResponse().getStatus();
            assertThat(status).as("%s %s as %s", method, path, names[i]).isEqualTo(expected[i]);
        }
    }

    protected User newUser(String name) {
        return users.save(new User(name, name + "@example.com", "hash"));
    }

    /** Replaces names like {id} and {target} with real ids. */
    protected String fill(String path) {
        return path.replace("{id}", community.getId().toString())
                .replace("{owner}", owner.getId().toString())
                .replace("{admin}", admin.getId().toString())
                .replace("{target}", target.getId().toString())
                .replace("{outsider}", outsider.getId().toString());
    }

    /** Sends a request as the given user. Null means not logged in. */
    protected ResultActions send(String method, String path, String body, User caller) throws Exception {
        var builder = request(HttpMethod.valueOf(method), path);
        if (body != null) {
            builder.contentType(MediaType.APPLICATION_JSON).content(body);
        }
        if (caller != null) {
            builder.header("Authorization", "Bearer " + tokenService.createAccessToken(caller).accessToken());
        }
        return mockMvc.perform(builder);
    }

    protected static String message(ResultActions result) throws Exception {
        return JsonPath.read(result.andReturn().getResponse().getContentAsString(), "$.message");
    }
}
