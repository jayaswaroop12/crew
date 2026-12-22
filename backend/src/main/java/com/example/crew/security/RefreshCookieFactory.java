package com.example.crew.security;

import java.time.Duration;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;

/** Builds the cookie that carries the refresh token. */
@Component
public class RefreshCookieFactory {

    public static final String NAME = "refresh_token";

    private final boolean secure;
    private final Duration lifetime;

    public RefreshCookieFactory(@Value("${app.cookie.secure}") boolean secure,
            @Value("${app.jwt.refresh-token-lifetime}") Duration lifetime) {
        this.secure = secure;
        this.lifetime = lifetime;
    }

    public ResponseCookie create(String refreshToken) {
        return build(refreshToken, lifetime);
    }

    /** An empty cookie with age 0 tells the browser to delete it. */
    public ResponseCookie delete() {
        return build("", Duration.ZERO);
    }

    private ResponseCookie build(String value, Duration maxAge) {
        return ResponseCookie.from(NAME, value)
                .httpOnly(true) // JavaScript cannot read it
                .secure(secure) // sent only over https
                .sameSite("Strict") // not sent when another website starts the request
                .path("/api/auth") // sent only to the auth endpoints
                .maxAge(maxAge)
                .build();
    }
}
