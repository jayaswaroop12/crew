package com.example.crew.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.example.crew.TestDatabaseConfig;
import com.example.crew.email.RecordedEmails;
import com.example.crew.entity.PasswordResetToken;
import com.example.crew.repository.PasswordResetTokenRepository;
import com.example.crew.repository.UserRepository;
import jakarta.servlet.http.Cookie;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/**
 * Tests the password reset with the codes from the emails.
 * Not @Transactional on purpose: emails are sent, and wrong tries are kept, only when changes are really saved.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import({TestDatabaseConfig.class, RecordedEmails.class})
class EmailCodeIntegrationTest {

    private static final String ASHA = "asha@example.com";
    private static final String WRONG = "This code is wrong or has expired. Check it or ask for a new one.";

    @Autowired private MockMvc mockMvc;
    @Autowired private RecordedEmails emails;
    @Autowired private UserRepository users;
    @Autowired private PasswordResetTokenRepository tokens;
    @Autowired private EmailCodeService codes;
    @Autowired private JdbcTemplate jdbc;

    @BeforeEach
    void register() throws Exception {
        emails.clear();
        send("register", "{\"name\":\"Buy at evil.example\",\"email\":\"Asha@Example.com\",\"password\":\"green-boat-7\","
                + "\"confirmPassword\":\"green-boat-7\"}").andExpect(status().isCreated());
    }

    @AfterEach
    void deleteUsers() {
        users.deleteAll(); // their codes are deleted with them
    }

    @Test
    void loginWorksRightAfterRegistering() throws Exception {
        login("green-boat-7").andExpect(status().isOk());
        assertThat(tokens.count()).isZero(); // registering creates no code
    }

    // ---- Codes ----

    @Test
    void savesOnlyAHashAndKeepsTheNameOutOfTheEmail() throws Exception {
        String code = askForCode(1);

        assertThat(tokens.findAll()).singleElement()
                .satisfies(saved -> assertThat(saved.getCodeHash()).hasSize(64).doesNotContain(code));
        RecordedEmails.Email email = emails.waitForEmail(1);
        assertThat(email.to()).isEqualTo(ASHA);
        assertThat(email.subject() + email.text()).contains("15 minutes").doesNotContain("evil");
    }

    @Test
    void fiveWrongTriesUseTheCodeUp() throws Exception {
        String code = askForCode(1);
        for (int i = 0; i < 5; i++) {
            reset(otherThan(code)).andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.fieldErrors.code").value(WRONG));
        }
        reset(code).andExpect(status().isBadRequest());

        waitAMinute();
        reset(askForCode(2)).andExpect(status().isNoContent());
    }

    @Test
    void guessesAtTheSameMomentAreAllCounted() throws Exception {
        String wrong = otherThan(askForCode(1));
        try (ExecutorService threads = Executors.newFixedThreadPool(5)) {
            for (int round = 0; round < 10; round++) { // a missing lock does not show every time
                jdbc.update("UPDATE password_reset_tokens SET wrong_tries = 0");
                CountDownLatch start = new CountDownLatch(1);
                List<Future<Integer>> answers = new ArrayList<>();
                for (int i = 0; i < 5; i++) {
                    answers.add(threads.submit(() -> {
                        start.await();
                        return reset(wrong).andReturn().getResponse().getStatus();
                    }));
                }
                start.countDown();
                for (Future<Integer> answer : answers) {
                    assertThat(answer.get()).isEqualTo(400);
                }
                assertThat(tokens.findAll()).singleElement()
                        .extracting(PasswordResetToken::getWrongTries).isEqualTo(5);
            }
        }
    }

    @Test
    void oldCodesStopWorking() throws Exception {
        String expired = askForCode(1);
        jdbc.update("UPDATE password_reset_tokens SET expires_at = now() - interval '1 second'");
        reset(expired).andExpect(status().isBadRequest());

        waitAMinute();
        String second = askForCode(2);
        waitAMinute();
        String newest = askForCode(3);
        if (!second.equals(newest)) { // one in a million: the same code again
            reset(second).andExpect(status().isBadRequest());
        }
        reset(newest).andExpect(status().isNoContent());
        reset(newest).andExpect(status().isBadRequest()); // works only once
    }

    @Test
    void limitsHowManyCodesOneInboxGets() throws Exception {
        forgot(ASHA);
        forgot(ASHA); // less than a minute later
        assertThat(tokens.count()).isEqualTo(1);

        for (int i = 0; i < 10; i++) {
            waitAMinute();
            forgot(ASHA);
        }
        assertThat(tokens.count()).isEqualTo(5);
    }

    @Test
    void neverSaysWhetherAnAccountExists() throws Exception {
        forgot("nobody@example.com"); // the same answer as for a real account

        assertThat(tokens.count()).isZero();
        reset("nobody@example.com", "123456", "new-password", "new-password")
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.fieldErrors.code").value(WRONG));
    }

    @Test
    void rejectsCodesThatAreNotSixDigits() throws Exception {
        askForCode(1);
        for (String bad : List.of("", "12345", "1234567", "12a456")) {
            reset(bad).andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.fieldErrors.code").value("Enter the 6 digits of the code"));
        }
        assertThat(tokens.findAll()).singleElement()
                .extracting(PasswordResetToken::getWrongTries).isEqualTo(0);
    }

    // ---- New password ----

    @Test
    void resetChangesThePasswordAndLogsOutAllDevices() throws Exception {
        Cookie phone = session();
        Cookie laptop = session();
        String code = askForCode(1);

        reset(code).andExpect(status().isNoContent());

        login("green-boat-7").andExpect(status().isUnauthorized());
        Cookie newLogin = login("new-password").andExpect(status().isOk()).andReturn().getResponse()
                .getCookie("refresh_token");
        for (Cookie device : List.of(phone, laptop)) {
            mockMvc.perform(post("/api/auth/refresh").cookie(device)).andExpect(status().isUnauthorized());
        }
        // An old device that wakes up later must not end the new login
        mockMvc.perform(post("/api/auth/refresh").cookie(newLogin)).andExpect(status().isOk());
    }

    @Test
    void aTypoInTheNewPasswordDoesNotUseTheCodeUp() throws Exception {
        String code = askForCode(1);

        reset(ASHA, code, "new-password", "other-password").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.confirmPassword").value("Passwords do not match"));
        reset(ASHA, code, "short", "short").andExpect(status().isBadRequest());

        reset(code).andExpect(status().isNoContent());
        login("new-password").andExpect(status().isOk());
    }

    @Test
    void cleanUpDeletesOnlyOldCodes() throws Exception {
        askForCode(1);
        jdbc.update("UPDATE password_reset_tokens SET created_at = now() - interval '25 hours'");
        askForCode(2);

        codes.deleteOld();

        assertThat(tokens.count()).isEqualTo(1);
    }

    // ---- Helpers ----

    private ResultActions send(String endpoint, String body) throws Exception {
        return mockMvc.perform(post("/api/auth/" + endpoint).contentType(MediaType.APPLICATION_JSON).content(body));
    }

    private ResultActions login(String password) throws Exception {
        return send("login", "{\"email\":\"%s\",\"password\":\"%s\"}".formatted(ASHA, password));
    }

    private Cookie session() throws Exception {
        return login("green-boat-7").andExpect(status().isOk()).andReturn().getResponse().getCookie("refresh_token");
    }

    private void forgot(String email) throws Exception {
        send("forgot-password", "{\"email\":\"" + email + "\"}").andExpect(status().isNoContent());
    }

    private String askForCode(int emailNumber) throws Exception {
        forgot(" ASHA@example.com ");
        return emails.waitForCode(emailNumber);
    }

    private ResultActions reset(String code) throws Exception {
        return reset(ASHA, code, "new-password", "new-password");
    }

    private ResultActions reset(String email, String code, String password, String confirm) throws Exception {
        String body = "{\"email\":\"%s\",\"code\":\"%s\",\"password\":\"%s\",\"confirmPassword\":\"%s\"}";
        return send("reset-password", body.formatted(email, code, password, confirm));
    }

    private static String otherThan(String code) {
        return code.equals("000000") ? "111111" : "000000";
    }

    /** Makes all codes one minute older instead of really waiting. */
    private void waitAMinute() {
        jdbc.update("UPDATE password_reset_tokens SET created_at = created_at - interval '61 seconds'");
    }
}
