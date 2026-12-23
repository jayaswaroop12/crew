package com.example.crew.entity;

/** The kinds of security events that we write down. */
public enum AuditEvent {
    LOGIN,
    LOGIN_FAILED,
    LOGOUT,
    PASSWORD_RESET,
    WRONG_EMAIL_CODE,
    /** A refresh token was used twice, so it may be stolen. */
    REFRESH_TOKEN_REUSED,
    /** A logged-in user tried something that their role does not allow. */
    ACCESS_DENIED,
    ROLE_CHANGED,
    MEMBER_REMOVED,
    TOO_MANY_REQUESTS
}
