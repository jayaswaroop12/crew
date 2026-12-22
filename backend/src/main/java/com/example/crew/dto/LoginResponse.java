package com.example.crew.dto;

/** Reply after a successful login. Send the token as "Authorization: Bearer &lt;accessToken&gt;". */
public record LoginResponse(String accessToken, String tokenType, long expiresInSeconds) {
}
