package com.example.crew.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.example.crew.TestDatabaseConfig;
import com.example.crew.email.RecordedEmails;
import com.example.crew.entity.EmailVerificationToken;
import com.example.crew.repository.EmailVerificationTokenRepository;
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
 * Tests email verification and password reset with the codes from the emails.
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
    @Autowired private EmailVerificationTokenRepository verificationTokens;
    @Autowired private PasswordResetTokenRepository resetTokens;
    @Autowired private EmailCodeService codes;
    @Autowired private JdbcTemplate jdbc;

    @BeforeEach
    void register() throws Exception {
        emails.clear();
        send("register", "{\"name\":\"Buy at evil.example\",\"email\":\"Asha@Example.com\",\"password\":\"password1\","
                + "\"confirmPassword\":\"password1\"}").andExpect(status().isCreated());
    }

    @AfterEach
    void deleteUsers() {
        users.deleteAll(); // their codes are deleted with them
    }

    // ---- Verify email ----

    @Test
    void loginWorksOnlyAfterVerifying() throws Exception {
        String code = emails.waitForCode(1);
        login("password1").andExpect(status().isForbidden())
                .andExpect(jsonPath("$.message").value("Please verify your email first"));
        // A stranger with a wrong password must not learn that the account is waiting
        login("wrong-pass").andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("Invalid email or password"));

        verify(code).andExpect(status().isNoContent());

        login("password1").andExpect(status().isOk());
        verify(code).andExpect(status().isBadRequest()); // works only once
    }

    @Test
    void savesOnlyAHashAndKeepsTheNameOutOfTheEmail() {
        String code = emails.waitForCode(1);

        assertThat(verificationTokens.findAll()).singleElement()
                .satisfies(saved -> assertThat(saved.getCodeHash()).hasSize(64).doesNotContain(code));
        RecordedEmails.Email email = emails.waitForEmail(1);
        assertThat(email.to()).isEqualTo(ASHA);
        assertThat(email.subject() + email.text()).contains("15 minutes").doesNotContain("evil");
    }

    @Test
    void fiveWrongTriesUseTheCodeUp() throws Exception {
        String code = emails.waitForCode(1);
        for (int i = 0; i < 5; i++) {
            verify(otherThan(code)).andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.fieldErrors.code").value(WRONG));
        }
        verify(code).andExpect(status().isBadRequest());

        waitAMinute();
        resend(ASHA);
        verify(emails.waitForCode(2)).andExpect(status().isNoContent());
    }

    @Test
    void guessesAtTheSameMomentAreAllCounted() throws Exception {
        String wrong = otherThan(emails.waitForCode(1));
        try (ExecutorService threads = Executors.newFixedThreadPool(5)) {
            for (int round = 0; round < 10; round++) { // a missing lock does not show every time
                jdbc.update("UPDATE email_verification_tokens SET wrong_tries = 0");
                CountDownLatch start = new CountDownLatch(1);
                List<Future<Integer>> answers = new ArrayList<>();
                for (int i = 0; i < 5; i++) {
                    answers.add(threads.submit(() -> {
                        start.await();
                        return verify(wrong).andReturn().getResponse().getStatus();
                    }));
                }
                start.countDown();
                for (Future<Integer> answer : answers) {
                    assertThat(answer.get()).isEqualTo(400);
                }
                assertThat(verificationTokens.findAll()).singleElement()
                        .extracting(EmailVerificationToken::getWrongTries).isEqualTo(5);
            }
        }
    }

    @Test
    void oldCodesStopWorking() throws Exception {
        String expired = emails.waitForCode(1);
        jdbc.update("UPDATE email_verification_tokens SET expires_at = now() - interval '1 second'");
        verify(expired).andExpect(status().isBadRequest());

        waitAMinute();
        resend(ASHA);
        String second = emails.waitForCode(2);
        waitAMinute();
        resend(ASHA);
        String newest = emails.waitForCode(3);
        if (!second.equals(newest)) { // one in a million: the same code again
            verify(second).andExpect(status().isBadRequest());
        }
        verify(newest).andExpect(status().isNoContent());
    }

    @Test
    void limitsHowManyCodesOneInboxGets() throws Exception {
        resend(ASHA); // less than a minute after registering
        assertThat(verificationTokens.count()).isEqualTo(1);

        for (int i = 0; i < 10; i++) {
            waitAMinute();
            resend(ASHA);
        }
        assertThat(verificationTokens.count()).isEqualTo(5);
    }

    @Test
    void neverSaysWhetherAnAccountExists() throws Exception {
        verify(emails.waitForCode(1)).andExpect(status().isNoContent());

        resend(ASHA); // already verified
        resend("nobody@example.com");
        send("forgot-password", "{\"email\":\"nobody@example.com\"}").andExpect(status().isNoContent());

        assertThat(verificationTokens.count() + resetTokens.count()).isZero();
        send("verify-email", "{\"email\":\"nobody@example.com\",\"code\":\"123456\"}")
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.fieldErrors.code").value(WRONG));
    }

    @Test
    void rejectsCodesThatAreNotSixDigits() throws Exception {
        for (String bad : List.of("", "12345", "1234567", "12a456")) {
            verify(bad).andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.fieldErrors.code").value("Enter the 6 digits of the code"));
        }
        assertThat(verificationTokens.findAll()).singleElement()
                .extracting(EmailVerificationToken::getWrongTries).isEqualTo(0);
    }

    // ---- Forgot password ----

    @Test
    void resetChangesThePasswordAndLogsOutAllDevices() throws Exception {
        verify(emails.waitForCode(1));
        Cookie phone = session();
        Cookie laptop = session();
        String code = askForReset(2);

        reset(code, "new-password", "new-password").andExpect(status().isNoContent());

        login("password1").andExpect(status().isUnauthorized());
        Cookie newLogin = login("new-password").andExpect(status().isOk()).andReturn().getResponse()
                .getCookie("refresh_token");
        for (Cookie device : List.of(phone, laptop)) {
            mockMvc.perform(post("/api/auth/refresh").cookie(device)).andExpect(status().isUnauthorized());
        }
        // An old device that wakes up later must not end the new login
        mockMvc.perform(post("/api/auth/refresh").cookie(newLogin)).andExpect(status().isOk());
        reset(code, "third-password", "third-password").andExpect(status().isBadRequest());
    }

    @Test
    void aTypoInTheNewPasswordDoesNotUseTheCodeUp() throws Exception {
        String code = askForReset(2);

        reset(code, "new-password", "other-password").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.confirmPassword").value("Passwords do not match"));
        reset(code, "short", "short").andExpect(status().isBadRequest());

        // The code came by email, so the address counts as verified too
        reset(code, "new-password", "new-password").andExpect(status().isNoContent());
        login("new-password").andExpect(status().isOk());
    }

    @Test
    void aCodeWorksOnlyForItsOwnPurpose() throws Exception {
        String verifyCode = emails.waitForCode(1);
        String resetCode = askForReset(2);

        if (!verifyCode.equals(resetCode)) {
            reset(verifyCode, "new-password", "new-password").andExpect(status().isBadRequest());
            verify(resetCode).andExpect(status().isBadRequest());
        }
        login("new-password").andExpect(status().isUnauthorized());
    }

    @Test
    void cleanUpDeletesOnlyOldCodes() throws Exception {
        askForReset(2);
        jdbc.update("UPDATE email_verification_tokens SET created_at = now() - interval '25 hours'");

        codes.deleteOld();

        assertThat(verificationTokens.count()).isZero();
        assertThat(resetTokens.count()).isEqualTo(1);
    }

    // ---- Helpers ----

    private ResultActions send(String endpoint, String body) throws Exception {
        return mockMvc.perform(post("/api/auth/" + endpoint).contentType(MediaType.APPLICATION_JSON).content(body));
    }

    private ResultActions login(String password) throws Exception {
        return send("login", "{\"email\":\"%s\",\"password\":\"%s\"}".formatted(ASHA, password));
    }

    private Cookie session() throws Exception {
        return login("password1").andExpect(status().isOk()).andReturn().getResponse().getCookie("refresh_token");
    }

    private ResultActions verify(String code) throws Exception {
        return send("verify-email", "{\"email\":\"%s\",\"code\":\"%s\"}".formatted(ASHA, code));
    }

    private void resend(String email) throws Exception {
        send("resend-code", "{\"email\":\"" + email + "\"}").andExpect(status().isNoContent());
    }

    private String askForReset(int emailNumber) throws Exception {
        send("forgot-password", "{\"email\":\" ASHA@example.com \"}").andExpect(status().isNoContent());
        return emails.waitForCode(emailNumber);
    }

    private ResultActions reset(String code, String password, String confirm) throws Exception {
        String body = "{\"email\":\"%s\",\"code\":\"%s\",\"password\":\"%s\",\"confirmPassword\":\"%s\"}";
        return send("reset-password", body.formatted(ASHA, code, password, confirm));
    }

    private static String otherThan(String code) {
        return code.equals("000000") ? "111111" : "000000";
    }

    /** Makes all codes one minute older instead of really waiting. */
    private void waitAMinute() {
        jdbc.update("UPDATE email_verification_tokens SET created_at = created_at - interval '61 seconds'");
    }
}
