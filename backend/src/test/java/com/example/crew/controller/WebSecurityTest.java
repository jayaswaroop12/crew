package com.example.crew.controller;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.example.crew.config.JwtConfig;
import com.example.crew.config.SecurityConfig;
import com.example.crew.dto.LoginResponse;
import com.example.crew.entity.AuditEvent;
import com.example.crew.security.ErrorResponseWriter;
import com.example.crew.security.RefreshCookieFactory;
import com.example.crew.security.RestAuthenticationEntryPoint;
import com.example.crew.service.AuditService;
import com.example.crew.service.AuthService;
import com.example.crew.service.IssuedTokens;
import org.apache.tomcat.util.http.InvalidParameterException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/** Checks rate limits, CORS and secure headers. Every test uses its own IP address. */
@WebMvcTest(controllers = AuthController.class, properties = {
        "app.rate-limit.login-per-minute=3",
        "app.rate-limit.register-per-hour=2",
        "app.rate-limit.refresh-per-minute=2",
        "app.rate-limit.check-code-per-minute=2",
        "app.rate-limit.send-code-per-hour=2",
        "app.rate-limit.requests-per-minute=8"})
@Import({SecurityConfig.class, JwtConfig.class, RestAuthenticationEntryPoint.class, ErrorResponseWriter.class,
        RefreshCookieFactory.class})
class WebSecurityTest {

    private static final String OUR_SITE = "http://localhost:5173";

    @Autowired private MockMvc mockMvc;
    @MockitoBean private AuthService authService;
    @MockitoBean private AuditService audit;

    @BeforeEach
    void setUp() {
        IssuedTokens tokens = new IssuedTokens(new LoginResponse("access", "Bearer", 900), "refresh");
        when(authService.login(any())).thenReturn(tokens);
        when(authService.refresh(any())).thenReturn(tokens);
    }

    @Test
    void blocksTooManyLoginsFromOneAddressOnly() throws Exception {
        for (int i = 0; i < 3; i++) {
            login("/api/auth/login", "10.0.0.1").andExpect(status().isOk());
        }
        login("/api/auth/login", "10.0.0.1")
                .andExpect(status().isTooManyRequests())
                .andExpect(header().exists("Retry-After"))
                .andExpect(jsonPath("$.status").value(429))
                .andExpect(jsonPath("$.message").value("Too many attempts. Please try again later."));
        login("/api/auth/login", "10.0.0.2").andExpect(status().isOk());
    }

    @Test
    void limitsEveryOtherLoginEndpointSeparately() throws Exception {
        for (String path : new String[] {"/api/auth/register", "/api/auth/refresh", "/api/auth/verify-email",
                "/api/auth/resend-code", "/api/auth/forgot-password", "/api/auth/reset-password"}) {
            String address = "10.0.1." + path.length(); // all these paths have a different length
            for (int i = 0; i < 2; i++) {
                login(path, address);
            }
            login(path, address).andExpect(status().isTooManyRequests());
            login("/api/auth/login", address).andExpect(status().isOk());
        }
    }

    @Test
    void limitsAllRequestsOfOneUserButNotTheOthers() throws Exception {
        for (int i = 0; i < 8; i++) {
            asUser("17", "10.0.0.6").andExpect(status().isNotFound());
        }
        asUser("17", "10.0.0.7").andExpect(status().isTooManyRequests()); // another address does not help
        asUser("18", "10.0.0.6").andExpect(status().isNotFound());
    }

    @Test
    void writesABlockedAddressDownOnlyOnce() throws Exception {
        for (int i = 0; i < 7; i++) {
            login("/api/auth/login", "10.0.0.8");
        }
        verify(audit, times(1)).record(AuditEvent.TOO_MANY_REQUESTS, null, "limit: login");
    }

    @Test
    void refusesLargeRequestsBeforeReadingThem() throws Exception {
        String large = "{\"email\":\"" + "a".repeat(100 * 1024) + "\"}";
        mockMvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content(large)
                        .header("Origin", OUR_SITE))
                .andExpect(status().isContentTooLarge())
                .andExpect(header().string("Access-Control-Allow-Origin", OUR_SITE))
                .andExpect(jsonPath("$.message").value("This request is too large"));
        verifyNoInteractions(authService);
    }

    @Test
    void refusesRequestsThatHideTheirSize() throws Exception {
        mockMvc.perform(post("/api/auth/login").header("Transfer-Encoding", "chunked"))
                .andExpect(status().isLengthRequired());
        verifyNoInteractions(authService);
    }

    @Test
    void allowsOnlyOurWebsite() throws Exception {
        mockMvc.perform(options("/api/auth/login").header("Origin", OUR_SITE)
                        .header("Access-Control-Request-Method", "POST")
                        .header("Access-Control-Request-Headers", "content-type"))
                .andExpect(status().isOk())
                .andExpect(header().string("Access-Control-Allow-Origin", OUR_SITE))
                .andExpect(header().string("Access-Control-Allow-Credentials", "true"));

        mockMvc.perform(post("/api/auth/refresh").header("Origin", "https://evil.example"))
                .andExpect(status().isForbidden())
                .andExpect(header().doesNotExist("Access-Control-Allow-Origin"));
    }

    @Test
    void ourWebsiteCanReadTheTooManyRequestsError() throws Exception {
        for (int i = 0; i < 2; i++) {
            refreshFromOurSite();
        }
        refreshFromOurSite()
                .andExpect(status().isTooManyRequests())
                .andExpect(header().string("Access-Control-Allow-Origin", OUR_SITE))
                .andExpect(header().string("Access-Control-Expose-Headers", "Retry-After"));
    }

    @Test
    void serverErrorsDoNotLeakDetails() throws Exception {
        when(authService.login(any())).thenThrow(new IllegalStateException("table users is broken"));

        login("/api/auth/login", "10.0.0.5")
                .andExpect(status().isInternalServerError())
                .andExpect(jsonPath("$.message").value("Something went wrong. Please try again."))
                .andExpect(content().string(not(containsString("table users"))));
    }

    @Test
    void aBrokenAddressIsNotAServerError() throws Exception {
        // The real Tomcat throws this for an address like /api/me/notifications?=
        when(authService.login(any())).thenThrow(new InvalidParameterException("Invalid chunk"));

        login("/api/auth/login", "10.0.0.9")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("The address has an invalid value"));
    }

    @Test
    void sendsSecureHeaders() throws Exception {
        mockMvc.perform(get("/api/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andExpect(header().string("X-Frame-Options", "DENY"))
                .andExpect(header().string("Referrer-Policy", "no-referrer"))
                .andExpect(header().string("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'"));
    }

    private ResultActions login(String path, String address) throws Exception {
        return mockMvc.perform(post(path).contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"a@example.com\",\"password\":\"password1\"}")
                .with(request -> {
                    request.setRemoteAddr(address);
                    return request;
                }));
    }

    /** The address does not exist, so an allowed request ends with 404. */
    private ResultActions asUser(String id, String address) throws Exception {
        return mockMvc.perform(get("/api/nothing-here").with(jwt().jwt(token -> token.subject(id))).with(request -> {
            request.setRemoteAddr(address);
            return request;
        }));
    }

    private ResultActions refreshFromOurSite() throws Exception {
        return mockMvc.perform(post("/api/auth/refresh").header("Origin", OUR_SITE).with(request -> {
            request.setRemoteAddr("10.0.0.4");
            return request;
        }));
    }
}
