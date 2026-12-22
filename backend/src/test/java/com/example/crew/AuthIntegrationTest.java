package com.example.crew;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.example.crew.config.JwtConfig;
import com.example.crew.entity.User;
import com.example.crew.repository.UserRepository;
import com.jayway.jsonpath.JsonPath;
import java.time.Instant;
import java.util.Map;
import javax.crypto.spec.SecretKeySpec;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

/** Tests register, login and /api/me through the real security filters and a real database. */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestDatabaseConfig.class)
@Transactional // undo all database changes after each test
class AuthIntegrationTest {

    private static final String PASSWORD = "Secret-pass-1";

    @Autowired private MockMvc mockMvc;
    @Autowired private JsonMapper jsonMapper;
    @Autowired private UserRepository users;
    @Autowired private JwtEncoder jwtEncoder;

    // ---- Register ----

    @Test
    void registersUserAndSavesOnlyAHash() throws Exception {
        register("Asha", "Asha@Example.com", PASSWORD, PASSWORD)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").isNumber())
                .andExpect(jsonPath("$.email").value("asha@example.com"))
                .andExpect(jsonPath("$.emailVerified").value(false))
                .andExpect(content().string(not(containsString("assword"))));

        User saved = users.findByEmail("asha@example.com").orElseThrow();
        assertThat(saved.getPasswordHash()).startsWith("$2").doesNotContain(PASSWORD);
    }

    @Test
    void rejectsBadInputWithAMessagePerField() throws Exception {
        register(" ", "not-an-email", "short", "")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.path").value("/api/auth/register"))
                .andExpect(jsonPath("$.fieldErrors.name").value("Name is required"))
                .andExpect(jsonPath("$.fieldErrors.email").value("Enter a valid email address"))
                .andExpect(jsonPath("$.fieldErrors.password").value("Password must have 8 to 72 characters"))
                .andExpect(jsonPath("$.fieldErrors.confirmPassword").value("Confirm your password"));
    }

    @Test
    void rejectsDifferentPasswords() throws Exception {
        register("Asha", "asha@example.com", PASSWORD, "Something-else")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.confirmPassword").value("Passwords do not match"));
        assertThat(users.existsByEmail("asha@example.com")).isFalse();
    }

    @Test
    void rejectsEmailThatIsAlreadyUsed() throws Exception {
        register("Asha", "asha@example.com", PASSWORD, PASSWORD).andExpect(status().isCreated());

        register("Copy", "ASHA@example.com", PASSWORD, PASSWORD)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("This email is already registered"));
    }

    @Test
    void rejectsBrokenJson() throws Exception {
        mockMvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content("{oops"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("The request body is missing or has an invalid value"));
    }

    // ---- Login ----

    @Test
    void logsInAndReadsOwnDetails() throws Exception {
        register("Asha", "asha@example.com", PASSWORD, PASSWORD);
        users.findByEmail("asha@example.com").orElseThrow().verifyEmail(); // EmailCodeIntegrationTest uses real codes

        String reply = login("ASHA@example.com", PASSWORD)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.tokenType").value("Bearer"))
                .andExpect(jsonPath("$.expiresInSeconds").value(900))
                .andReturn().getResponse().getContentAsString();

        me(JsonPath.read(reply, "$.accessToken"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Asha"))
                .andExpect(jsonPath("$.email").value("asha@example.com"))
                .andExpect(content().string(not(containsString("assword"))));
    }

    @Test
    void givesTheSameErrorForWrongPasswordAndUnknownEmail() throws Exception {
        register("Asha", "asha@example.com", PASSWORD, PASSWORD);

        login("asha@example.com", "Wrong-pass-1")
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("Invalid email or password"));
        login("nobody@example.com", PASSWORD)
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("Invalid email or password"));
    }

    @Test
    void rejectsEmptyLogin() throws Exception {
        login("", "")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.email").value("Email is required"))
                .andExpect(jsonPath("$.fieldErrors.password").value("Password is required"));
    }

    // ---- Tokens ----

    @Test
    void rejectsMissingToken() throws Exception {
        mockMvc.perform(get("/api/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("Please log in to continue"))
                .andExpect(jsonPath("$.path").value("/api/me"));
    }

    @Test
    void rejectsChangedToken() throws Exception {
        String[] parts = token(jwtEncoder, JwtConfig.ISSUER, savedUserId(), 900).split("\\.");
        String otherPayload = token(jwtEncoder, JwtConfig.ISSUER, 999_999L, 900).split("\\.")[1];

        // Another user's id with the old signature must not work
        me(parts[0] + "." + otherPayload + "." + parts[2]).andExpect(status().isUnauthorized());
    }

    @Test
    void rejectsTokenSignedWithAnotherKey() throws Exception {
        byte[] otherKey = "a-completely-different-key-with-enough-bytes".getBytes();
        JwtEncoder attacker = NimbusJwtEncoder.withSecretKey(new SecretKeySpec(otherKey, "HmacSHA256"))
                .algorithm(MacAlgorithm.HS256).build();

        me(token(attacker, JwtConfig.ISSUER, savedUserId(), 900)).andExpect(status().isUnauthorized());
    }

    @Test
    void rejectsExpiredTokenAndWrongIssuer() throws Exception {
        Long id = savedUserId();

        me(token(jwtEncoder, JwtConfig.ISSUER, id, 900)).andExpect(status().isOk()); // proves the helper works
        me(token(jwtEncoder, JwtConfig.ISSUER, id, -120)).andExpect(status().isUnauthorized());
        me(token(jwtEncoder, "someone-else", id, 900)).andExpect(status().isUnauthorized());
    }

    @Test
    void rejectsTokenOfDeletedUser() throws Exception {
        me(token(jwtEncoder, JwtConfig.ISSUER, 999_999L, 900)).andExpect(status().isUnauthorized());
    }

    // ---- Addresses ----

    @Test
    void protectsUnknownAddressesAndUsesTheSameFormatFor404() throws Exception {
        mockMvc.perform(get("/api/unknown")).andExpect(status().isUnauthorized());
        // Swagger is hidden unless SWAGGER_ENABLED is true
        mockMvc.perform(get("/swagger-ui/index.html")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/v3/api-docs")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/unknown")
                        .header("Authorization", "Bearer " + token(jwtEncoder, JwtConfig.ISSUER, savedUserId(), 900)))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404))
                .andExpect(jsonPath("$.path").value("/api/unknown"));
    }

    // ---- Helpers ----

    private ResultActions register(String name, String email, String password, String confirm) throws Exception {
        return postJson("/api/auth/register",
                Map.of("name", name, "email", email, "password", password, "confirmPassword", confirm));
    }

    private ResultActions login(String email, String password) throws Exception {
        return postJson("/api/auth/login", Map.of("email", email, "password", password));
    }

    private ResultActions postJson(String path, Map<String, String> body) throws Exception {
        return mockMvc.perform(post(path).contentType(MediaType.APPLICATION_JSON)
                .content(jsonMapper.writeValueAsString(body)));
    }

    private ResultActions me(String token) throws Exception {
        return mockMvc.perform(get("/api/me").header("Authorization", "Bearer " + token));
    }

    private Long savedUserId() {
        return users.saveAndFlush(new User("Test", "test@example.com", "hash")).getId();
    }

    /** Makes a token that expires after the given seconds. A negative number means it already expired. */
    private static String token(JwtEncoder encoder, String issuer, Long userId, long seconds) {
        Instant now = Instant.now();
        JwtClaimsSet claims = JwtClaimsSet.builder().issuer(issuer).subject(userId.toString())
                .issuedAt(now.minusSeconds(600)).expiresAt(now.plusSeconds(seconds)).build();
        return encoder.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims))
                .getTokenValue();
    }
}
