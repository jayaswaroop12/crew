package com.example.crew.service;

import com.example.crew.dto.LoginResponse;

/** Both tokens after a login or refresh. The refresh token goes into a cookie, never into the JSON. */
public record IssuedTokens(LoginResponse response, String refreshToken) {
}
