package com.example.crew.security;

import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;

/** Finds the logged-in user outside of controllers. Controllers use {@link CurrentUserId}. */
public final class LoggedInUser {

    private LoggedInUser() {
    }

    /** The id from the checked access token, or null if nobody is logged in. */
    public static Long idOrNull() {
        return SecurityContextHolder.getContext().getAuthentication() instanceof JwtAuthenticationToken token
                ? Long.valueOf(token.getName()) : null;
    }
}
