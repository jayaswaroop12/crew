package com.example.crew.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/** Limits against guessing and flooding. Spring fills this from "app.rate-limit" in application.properties. */
@ConfigurationProperties("app.rate-limit")
public record RateLimitProperties(int loginPerMinute, int registerPerHour, int refreshPerMinute, int checkCodePerMinute,
        int sendCodePerHour, int wrongPasswordsPerAccount, int requestsPerMinute) {
}
