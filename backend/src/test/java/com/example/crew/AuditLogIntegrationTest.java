package com.example.crew;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.tuple;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.example.crew.email.RecordedEmails;
import com.example.crew.entity.AuditEntry;
import com.example.crew.entity.AuditEvent;
import com.example.crew.entity.User;
import com.example.crew.repository.AuditEntryRepository;
import com.example.crew.service.AuditService;
import jakarta.servlet.http.Cookie;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.ResultActions;

/** Checks that security events are written down, and that guessing one account's password is stopped. */
@TestPropertySource(properties = "app.rate-limit.wrong-passwords-per-account=3")
@Import(RecordedEmails.class)
class AuditLogIntegrationTest extends CommunityTestBase {

    private static final String PASSWORD = "Right-pass-1";
    private static int nextEmail = 1;

    @Autowired private AuditEntryRepository entries;
    @Autowired private AuditService audit;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private RecordedEmails emails;
    @Autowired private JdbcTemplate jdbc;

    private User asha;

    @BeforeEach
    void createAccount() {
        entries.deleteAllInBatch();
        emails.clear();
        // A new email for every test, because the limiter remembers the old ones
        asha = new User("Asha", "asha" + nextEmail++ + "@example.com", passwordEncoder.encode(PASSWORD));
        asha.verifyEmail();
        users.save(asha);
    }

    @Test
    void recordsLoginsAndLogouts() throws Exception {
        login(asha.getEmail(), "Wrong-pass-1", "10.0.0.1").andExpect(status().isUnauthorized());
        login("nobody@example.com", PASSWORD, "10.0.0.1").andExpect(status().isUnauthorized());
        Cookie cookie = login(asha.getEmail(), PASSWORD, "10.0.0.2").andExpect(status().isOk())
                .andReturn().getResponse().getCookie("refresh_token");
        mockMvc.perform(post("/api/auth/logout").cookie(cookie)).andExpect(status().isNoContent());
        mockMvc.perform(post("/api/auth/logout").cookie(cookie)).andExpect(status().isNoContent()); // nothing new

        assertThat(entries.findAll()).extracting(AuditEntry::getEvent, AuditEntry::getUserId, AuditEntry::getDetails,
                        AuditEntry::getIpAddress)
                .containsExactly(
                        tuple(AuditEvent.LOGIN_FAILED, asha.getId(), "wrong password", "10.0.0.1"),
                        tuple(AuditEvent.LOGIN_FAILED, null, "unknown email", "10.0.0.1"),
                        tuple(AuditEvent.LOGIN, asha.getId(), null, "10.0.0.2"),
                        tuple(AuditEvent.LOGOUT, asha.getId(), null, "127.0.0.1"));
    }

    @Test
    void recordsALoginBeforeTheEmailIsVerified() throws Exception {
        String email = "ravi" + nextEmail++ + "@example.com";
        User ravi = users.save(new User("Ravi", email, passwordEncoder.encode(PASSWORD)));

        login(ravi.getEmail(), PASSWORD, "10.0.0.1").andExpect(status().isForbidden());

        assertOnly(AuditEvent.LOGIN_FAILED, ravi, "email not verified");
    }

    @Test
    void recordsRefusedAccessEvenThoughTheRequestFails() throws Exception {
        String path = fill("/api/communities/{id}/events/{event}");
        send("DELETE", path, null, member).andExpect(status().isForbidden());

        assertOnly(AuditEvent.ACCESS_DENIED, member, "DELETE " + path);
    }

    @Test
    void recordsRoleChangesAndRemovals() throws Exception {
        String path = fill("/api/communities/{id}/members/{target}");
        send("PATCH", path, "{\"role\":\"ADMIN\"}", owner).andExpect(status().isOk());
        send("PATCH", path, "{\"role\":\"ADMIN\"}", owner).andExpect(status().isOk()); // no change, no entry
        send("DELETE", path, null, owner).andExpect(status().isNoContent());

        assertThat(entries.findAll()).extracting(AuditEntry::getEvent, AuditEntry::getDetails).containsExactly(
                tuple(AuditEvent.ROLE_CHANGED, fill("community {id}: user {target} is now ADMIN")),
                tuple(AuditEvent.MEMBER_REMOVED, fill("community {id}: user {target}")));
    }

    @Test
    void recordsAStolenRefreshToken() throws Exception {
        Cookie old = login(asha.getEmail(), PASSWORD, "10.0.0.1").andReturn().getResponse().getCookie("refresh_token");
        mockMvc.perform(post("/api/auth/refresh").cookie(old)).andExpect(status().isOk());
        mockMvc.perform(post("/api/auth/refresh").cookie(old)).andExpect(status().isUnauthorized());

        assertThat(events()).containsExactly(AuditEvent.LOGIN, AuditEvent.REFRESH_TOKEN_REUSED);
    }

    @Test
    void stopsGuessingOneAccountFromManyAddresses() throws Exception {
        for (int i = 1; i <= 3; i++) {
            login(asha.getEmail(), "Wrong-pass-" + i, "10.0.1." + i).andExpect(status().isUnauthorized());
        }
        for (int i = 4; i <= 6; i++) { // even the right password must wait now
            login(asha.getEmail().toUpperCase(), PASSWORD, "10.0.1." + i)
                    .andExpect(status().isTooManyRequests())
                    .andExpect(result -> assertThat(Integer.parseInt(result.getResponse().getHeader("Retry-After")))
                            .isBetween(1, 301))
                    .andExpect(jsonPath("$.message")
                            .value("Too many wrong passwords. Wait a few minutes or choose a new password."));
        }
        assertThat(events()).containsExactly(AuditEvent.LOGIN_FAILED, AuditEvent.LOGIN_FAILED,
                AuditEvent.LOGIN_FAILED, AuditEvent.TOO_MANY_REQUESTS); // blocked tries are written down once
    }

    @Test
    void anUnknownEmailIsBlockedInTheSameWay() throws Exception {
        String unknown = "unknown" + nextEmail++ + "@example.com";
        for (int i = 1; i <= 3; i++) {
            login(unknown, PASSWORD, "10.0.2." + i).andExpect(status().isUnauthorized());
        }
        login(unknown, PASSWORD, "10.0.2.4").andExpect(status().isTooManyRequests()).andExpect(jsonPath("$.message")
                .value("Too many wrong passwords. Wait a few minutes or choose a new password."));
    }

    @Test
    void rightPasswordsAreNeverCounted() throws Exception {
        for (int i = 0; i < 6; i++) {
            login(asha.getEmail(), PASSWORD, "10.0.3.1").andExpect(status().isOk());
        }
    }

    @Test
    void aNewPasswordEndsTheBlock() throws Exception {
        for (int i = 1; i <= 4; i++) {
            login(asha.getEmail(), "Wrong-pass-" + i, "10.0.4." + i);
        }
        auth("forgot-password", "{\"email\":\"%s\"}".formatted(asha.getEmail())).andExpect(status().isNoContent());
        String code = emails.waitForCode(1);
        String wrong = code.equals("000000") ? "000001" : "000000";
        String body = "{\"email\":\"%s\",\"code\":\"%s\",\"password\":\"New-pass-1\","
                + "\"confirmPassword\":\"New-pass-1\"}";
        auth("reset-password", body.formatted(asha.getEmail(), wrong)).andExpect(status().isBadRequest());
        auth("reset-password", body.formatted(asha.getEmail(), code)).andExpect(status().isNoContent());

        login(asha.getEmail(), "New-pass-1", "10.0.4.9").andExpect(status().isOk());
        assertThat(events()).endsWith(AuditEvent.WRONG_EMAIL_CODE, AuditEvent.PASSWORD_RESET, AuditEvent.LOGIN);
        // Nothing secret or typed may end up in the log
        assertThat(entries.findAll()).noneMatch(entry -> entry.getDetails() != null
                && (entry.getDetails().contains(code) || entry.getDetails().contains("pass-")
                        || entry.getDetails().contains("@")));
    }

    @Test
    void shortensLongDetailsAndForgetsAfter90Days() {
        audit.record(AuditEvent.ACCESS_DENIED, 1L, "x".repeat(500));
        audit.record(AuditEvent.ACCESS_DENIED, 2L, "new");
        assertThat(entries.findAll().getFirst().getDetails()).hasSize(200);

        jdbc.update("UPDATE audit_log SET created_at = now() - interval '91 days' WHERE user_id = 1");
        audit.deleteOld();

        assertThat(entries.findAll()).extracting(AuditEntry::getUserId).containsExactly(2L);
    }

    private void assertOnly(AuditEvent event, User user, String details) {
        assertThat(entries.findAll()).singleElement().satisfies(entry -> {
            assertThat(entry.getEvent()).isEqualTo(event);
            assertThat(entry.getUserId()).isEqualTo(user.getId());
            assertThat(entry.getDetails()).isEqualTo(details);
        });
    }

    private List<AuditEvent> events() {
        return entries.findAll().stream().map(AuditEntry::getEvent).toList();
    }

    private ResultActions auth(String path, String body) throws Exception {
        return mockMvc.perform(post("/api/auth/" + path).contentType(MediaType.APPLICATION_JSON).content(body));
    }

    private ResultActions login(String email, String password, String address) throws Exception {
        return mockMvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"%s\",\"password\":\"%s\"}".formatted(email, password))
                .with(request -> {
                    request.setRemoteAddr(address);
                    return request;
                }));
    }
}
