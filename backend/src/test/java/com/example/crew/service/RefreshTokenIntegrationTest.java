package com.example.crew.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.cookie;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.example.crew.TestDatabaseConfig;
import com.example.crew.entity.RefreshToken;
import com.example.crew.entity.User;
import com.example.crew.repository.RefreshTokenRepository;
import com.example.crew.repository.UserRepository;
import com.jayway.jsonpath.JsonPath;
import jakarta.servlet.http.Cookie;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/**
 * Tests refresh and logout. It is not @Transactional on purpose: the changes must really be saved,
 * to prove that a stolen token cancels all sessions even though the request itself fails.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestDatabaseConfig.class)
class RefreshTokenIntegrationTest {

    private static final String COOKIE = "refresh_token";

    @Autowired private MockMvc mockMvc;
    @Autowired private UserRepository users;
    @Autowired private RefreshTokenRepository refreshTokens;
    @Autowired private RefreshTokenService refreshTokenService;
    @Autowired private PasswordEncoder passwordEncoder;

    private User asha;

    @BeforeEach
    void createUser() {
        asha = new User("Asha", "asha@example.com", passwordEncoder.encode("password1"));
        asha.verifyEmail();
        users.save(asha);
    }

    @AfterEach
    void deleteUsers() {
        users.deleteAll(); // their tokens are deleted with them
    }

    @Test
    void loginSetsASafeCookieAndSavesOnlyAHash() throws Exception {
        String token = login()
                .andExpect(cookie().httpOnly(COOKIE, true))
                .andExpect(cookie().secure(COOKIE, true))
                .andExpect(cookie().sameSite(COOKIE, "Strict"))
                .andExpect(cookie().path(COOKIE, "/api/auth"))
                .andExpect(cookie().maxAge(COOKIE, (int) Duration.ofDays(7).toSeconds()))
                .andReturn().getResponse().getCookie(COOKIE).getValue();

        assertThat(refreshTokens.findAll()).singleElement()
                .satisfies(saved -> assertThat(saved.getTokenHash()).hasSize(64).isNotEqualTo(token));
        login().andExpect(content().string(not(containsString("refresh"))));
    }

    @Test
    void refreshGivesANewPairThatWorks() throws Exception {
        String oldToken = newSession();

        MockHttpServletResponse reply = refresh(oldToken).andExpect(status().isOk()).andReturn().getResponse();

        String newToken = reply.getCookie(COOKIE).getValue();
        assertThat(newToken).isNotEqualTo(oldToken);
        String accessToken = JsonPath.read(reply.getContentAsString(), "$.accessToken");
        mockMvc.perform(get("/api/me").header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("asha@example.com"));
        refresh(newToken).andExpect(status().isOk());
    }

    @Test
    void usingATokenTwiceCancelsAllSessions() throws Exception {
        String stolen = newSession();
        String otherDevice = newSession();
        String current = tokenFrom(refresh(stolen).andExpect(status().isOk()));

        refresh(stolen).andExpect(status().isUnauthorized());

        refresh(current).andExpect(status().isUnauthorized());
        String newLogin = newSession();
        refresh(otherDevice).andExpect(status().isUnauthorized());
        refresh(stolen).andExpect(status().isUnauthorized());
        refresh(newLogin).andExpect(status().isOk()); // the old tokens cannot end a new login
    }

    @Test
    void onlyOneOfTwoSimultaneousRefreshesWorks() throws Exception {
        String token = newSession();
        CountDownLatch start = new CountDownLatch(1);
        Callable<Integer> attempt = () -> {
            start.await();
            return refresh(token).andReturn().getResponse().getStatus();
        };
        try (ExecutorService threads = Executors.newFixedThreadPool(2)) {
            var first = threads.submit(attempt);
            var second = threads.submit(attempt);
            start.countDown();
            assertThat(List.of(first.get(), second.get())).containsExactlyInAnyOrder(200, 401);
        }
        assertThat(refreshTokens.count()).isZero(); // the second one looked stolen, so every login ended
    }

    @Test
    void rejectsMissingFakeAndExpiredTokens() throws Exception {
        refreshTokens.save(new RefreshToken(asha, RefreshTokenService.hash("old"), Instant.now().minusSeconds(5)));

        mockMvc.perform(post("/api/auth/refresh"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("Please log in to continue"));
        refresh("fake").andExpect(status().isUnauthorized());
        refresh("old").andExpect(status().isUnauthorized());
    }

    @Test
    void logoutCancelsOnlyThisSessionAndIsHarmlessTwice() throws Exception {
        String thisDevice = newSession();
        String otherDevice = newSession();

        for (int i = 0; i < 2; i++) {
            logout(thisDevice).andExpect(status().isNoContent()).andExpect(cookie().maxAge(COOKIE, 0));
        }
        mockMvc.perform(post("/api/auth/logout")).andExpect(status().isNoContent());

        refresh(otherDevice).andExpect(status().isOk());
        refresh(thisDevice).andExpect(status().isUnauthorized());
    }

    @Test
    void brokenAccessTokenDoesNotBlockRefreshOrLogout() throws Exception {
        String token = tokenFrom(mockMvc.perform(post("/api/auth/refresh")
                .cookie(new Cookie(COOKIE, newSession())).header("Authorization", "Bearer broken"))
                .andExpect(status().isOk()));
        mockMvc.perform(post("/api/auth/logout")
                .cookie(new Cookie(COOKIE, token)).header("Authorization", "Bearer broken"))
                .andExpect(status().isNoContent());
    }

    @Test
    void cleanUpDeletesOnlyExpiredTokens() throws Exception {
        String active = newSession();
        refreshTokens.save(new RefreshToken(asha, RefreshTokenService.hash("old"), Instant.now().minusSeconds(5)));

        refreshTokenService.deleteExpired();

        assertThat(refreshTokens.findAll()).extracting(RefreshToken::getTokenHash)
                .containsExactly(RefreshTokenService.hash(active));
    }

    private ResultActions login() throws Exception {
        return mockMvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"asha@example.com\",\"password\":\"password1\"}")).andExpect(status().isOk());
    }

    private String newSession() throws Exception {
        return tokenFrom(login());
    }

    private ResultActions refresh(String token) throws Exception {
        return mockMvc.perform(post("/api/auth/refresh").cookie(new Cookie(COOKIE, token)));
    }

    private ResultActions logout(String token) throws Exception {
        return mockMvc.perform(post("/api/auth/logout").cookie(new Cookie(COOKIE, token)));
    }

    private static String tokenFrom(ResultActions result) {
        return result.andReturn().getResponse().getCookie(COOKIE).getValue();
    }
}
