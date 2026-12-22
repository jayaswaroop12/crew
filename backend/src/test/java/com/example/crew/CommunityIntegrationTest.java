package com.example.crew;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.example.crew.entity.ActivityLog;
import com.example.crew.entity.Community;
import com.example.crew.entity.CommunityMember;
import com.example.crew.entity.CommunityRole;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

/** Tests communities, invites and members with an owner, an admin, a member and an outsider. */
class CommunityIntegrationTest extends CommunityTestBase {

    // ---- Who may do what: every row is one endpoint, tried by every role ----

    @ParameterizedTest(name = "{0} {1}")
    @CsvSource(delimiter = '|', textBlock = """
            GET    | /api/communities/{id}                    |                   | 200 | 200 | 200 | 403
            GET    | /api/communities/{id}/members            |                   | 200 | 200 | 200 | 403
            DELETE | /api/communities/{id}                    |                   | 204 | 403 | 403 | 403
            PATCH  | /api/communities/{id}/members/{target}   | {"role":"ADMIN"}  | 200 | 403 | 403 | 403
            DELETE | /api/communities/{id}/members/{target}   |                   | 204 | 204 | 403 | 403
            DELETE | /api/communities/{id}/members/{admin}    |                   | 204 | 403 | 403 | 403
            DELETE | /api/communities/{id}/members/{owner}    |                   | 403 | 403 | 403 | 403
            DELETE | /api/communities/{id}/members/me         |                   | 403 | 204 | 204 | 403
            POST   | /api/communities/{id}/invite-code        |                   | 200 | 200 | 403 | 403
            GET    | /api/invites/invite-1                    |                   | 200 | 200 | 200 | 200
            POST   | /api/invites/invite-1/join               |                   | 409 | 409 | 409 | 201
            """)
    void checksEveryRole(String method, String path, String body, int asOwner, int asAdmin, int asMember,
            int asOutsider) throws Exception {
        checkRoles(method, path, body, asOwner, asAdmin, asMember, asOutsider);
    }

    // ---- Communities ----

    @Test
    void createsCommunityAndListsOnlyMine() throws Exception {
        send("POST", "/api/communities", "{\"name\":\" Book club \",\"description\":\" \"}", outsider)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.name").value("Book club"))
                .andExpect(jsonPath("$.description").doesNotExist())
                .andExpect(jsonPath("$.myRole").value("OWNER"))
                .andExpect(jsonPath("$.memberCount").value(1))
                .andExpect(jsonPath("$.inviteCode").isNotEmpty());

        send("GET", "/api/communities", null, outsider)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].name", contains("Book club")));
        send("GET", "/api/communities", null, member)
                .andExpect(jsonPath("$[*].name", contains("Trekkers")))
                .andExpect(jsonPath("$[0].memberCount").value(4));
    }

    @Test
    void rejectsBadInput() throws Exception {
        send("POST", "/api/communities", "{\"name\":\"\"}", owner)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.name").value("Name is required"));
        send("GET", "/api/communities/not-a-number", null, owner).andExpect(status().isBadRequest());
        send("GET", "/api/communities", null, null).andExpect(status().isUnauthorized());
        send("POST", "/api/communities", "{\"name\":\"x\"}", null).andExpect(status().isUnauthorized());
    }

    @Test
    void showsInviteCodeOnlyToOwnerAndAdmin() throws Exception {
        send("GET", fill("/api/communities/{id}"), null, admin).andExpect(jsonPath("$.inviteCode").value("invite-1"));
        send("GET", fill("/api/communities/{id}"), null, member).andExpect(jsonPath("$.inviteCode").doesNotExist());
        send("GET", "/api/communities", null, member).andExpect(content().string(not(containsString("invite-1"))));
    }

    @Test
    void unknownCommunityLooksTheSameAsAForbiddenOne() throws Exception {
        String forbidden = message(send("GET", fill("/api/communities/{id}"), null, outsider)
                .andExpect(status().isForbidden()));
        String unknown = message(send("GET", "/api/communities/999999", null, outsider)
                .andExpect(status().isForbidden()));
        assertThat(unknown).isEqualTo(forbidden);
    }

    @Test
    void deletingACommunityRemovesEverythingInside() throws Exception {
        send("DELETE", fill("/api/communities/{id}"), null, owner).andExpect(status().isNoContent());

        assertThat(communities.count()).isZero();
        assertThat(members.count()).isZero();
        assertThat(users.count()).isEqualTo(5);
    }

    // ---- Invites ----

    @Test
    void joinsAsMemberAndRecordsActivity() throws Exception {
        send("GET", "/api/invites/invite-1", null, outsider)
                .andExpect(jsonPath("$.communityName").value("Trekkers"))
                .andExpect(jsonPath("$.length()").value(1)); // the name and nothing else
        send("POST", "/api/invites/invite-1/join", null, outsider)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.myRole").value("MEMBER"))
                .andExpect(jsonPath("$.memberCount").value(5));

        send("GET", fill("/api/communities/{id}"), null, outsider).andExpect(status().isOk());
        assertThat(activityLog.findAll()).extracting(ActivityLog::getAction).containsExactly("joined the community");
    }

    @Test
    void oldInviteLinkStopsWorking() throws Exception {
        String newCode = JsonPath.read(send("POST", fill("/api/communities/{id}/invite-code"), null, admin)
                .andReturn().getResponse().getContentAsString(), "$.inviteCode");

        send("POST", "/api/invites/invite-1/join", null, outsider)
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("This invite link is not valid"));
        send("POST", "/api/invites/" + newCode + "/join", null, outsider).andExpect(status().isCreated());
    }

    // ---- Members ----

    @Test
    void listsMembersByRoleWithoutEmails() throws Exception {
        send("GET", fill("/api/communities/{id}/members"), null, member)
                .andExpect(jsonPath("$", hasSize(4)))
                .andExpect(jsonPath("$[*].role", contains("OWNER", "ADMIN", "MEMBER", "MEMBER")))
                .andExpect(content().string(not(containsString("@"))));
    }

    @Test
    void promotedMemberGetsAdminRightsAndLosesThemAgain() throws Exception {
        send("POST", fill("/api/communities/{id}/invite-code"), null, target).andExpect(status().isForbidden());

        send("PATCH", fill("/api/communities/{id}/members/{target}"), "{\"role\":\"ADMIN\"}", owner)
                .andExpect(jsonPath("$.role").value("ADMIN"));
        send("POST", fill("/api/communities/{id}/invite-code"), null, target).andExpect(status().isOk());

        send("PATCH", fill("/api/communities/{id}/members/{target}"), "{\"role\":\"MEMBER\"}", owner)
                .andExpect(jsonPath("$.role").value("MEMBER"));
        send("POST", fill("/api/communities/{id}/invite-code"), null, target).andExpect(status().isForbidden());
    }

    @Test
    void removedMemberLosesAccessImmediately() throws Exception {
        send("DELETE", fill("/api/communities/{id}/members/{target}"), null, admin).andExpect(status().isNoContent());

        send("GET", fill("/api/communities/{id}"), null, target).andExpect(status().isForbidden());
        send("DELETE", fill("/api/communities/{id}/members/{target}"), null, admin).andExpect(status().isNotFound());
    }

    @Test
    void protectsTheOwnerRole() throws Exception {
        String path = fill("/api/communities/{id}/members/{target}");
        send("PATCH", path, "{\"role\":\"OWNER\"}", owner)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.role").value("Choose ADMIN or MEMBER"));
        send("PATCH", path, "{\"role\":\"KING\"}", owner).andExpect(status().isBadRequest());
        send("PATCH", path, "{}", owner).andExpect(status().isBadRequest());
        send("PATCH", fill("/api/communities/{id}/members/{owner}"), "{\"role\":\"MEMBER\"}", owner)
                .andExpect(status().isForbidden());
        send("PATCH", fill("/api/communities/{id}/members/{outsider}"), "{\"role\":\"ADMIN\"}", owner)
                .andExpect(status().isNotFound());
    }

    @Test
    void ownerOfOneCommunityHasNoPowerInAnother() throws Exception {
        Community other = communities.save(new Community("Other", null, "invite-2", outsider));
        members.save(new CommunityMember(other, outsider, CommunityRole.OWNER));

        send("DELETE", fill("/api/communities/{id}"), null, outsider).andExpect(status().isForbidden());
        send("DELETE", "/api/communities/" + other.getId() + "/members/" + target.getId(), null, outsider)
                .andExpect(status().isNotFound());
        assertThat(members.findByCommunityIdAndUserId(community.getId(), target.getId())).isPresent();
    }
}
