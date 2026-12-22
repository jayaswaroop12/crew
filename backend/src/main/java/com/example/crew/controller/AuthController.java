package com.example.crew.controller;

import com.example.crew.dto.EmailRequest;
import com.example.crew.dto.LoginRequest;
import com.example.crew.dto.LoginResponse;
import com.example.crew.dto.RegisterRequest;
import com.example.crew.dto.ResetPasswordRequest;
import com.example.crew.dto.UserResponse;
import com.example.crew.dto.VerifyEmailRequest;
import com.example.crew.security.RefreshCookieFactory;
import com.example.crew.service.AuthService;
import com.example.crew.service.IssuedTokens;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirements;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CookieValue;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Public endpoints for creating an account, logging in and out, and the codes we send by email. */
@Tag(name = "1. Login")
@SecurityRequirements // no login needed
@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;
    private final RefreshCookieFactory refreshCookies;

    public AuthController(AuthService authService, RefreshCookieFactory refreshCookies) {
        this.authService = authService;
        this.refreshCookies = refreshCookies;
    }

    @Operation(summary = "Create an account and email a 6-digit code")
    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED) // 201 means "something new was created"
    public UserResponse register(@Valid @RequestBody RegisterRequest request) {
        return authService.register(request);
    }

    @Operation(summary = "Log in and get an access token (403 if the email is not verified yet)")
    @PostMapping("/login")
    public ResponseEntity<LoginResponse> login(@Valid @RequestBody LoginRequest request) {
        return withCookie(authService.login(request));
    }

    /** Gives new tokens. The browser sends the refresh cookie by itself. */
    @Operation(summary = "Swap the refresh cookie for new tokens")
    @PostMapping("/refresh")
    public ResponseEntity<LoginResponse> refresh(
            @CookieValue(name = RefreshCookieFactory.NAME, required = false) String refreshToken) {
        return withCookie(authService.refresh(refreshToken));
    }

    /** Cancels the refresh token and deletes the cookie. 204 means "done, nothing to show". */
    @Operation(summary = "Cancel the refresh token")
    @PostMapping("/logout")
    public ResponseEntity<Void> logout(
            @CookieValue(name = RefreshCookieFactory.NAME, required = false) String refreshToken) {
        authService.logout(refreshToken);
        return ResponseEntity.noContent()
                .header(HttpHeaders.SET_COOKIE, refreshCookies.delete().toString())
                .build();
    }

    @Operation(summary = "Verify the email address with the code")
    @PostMapping("/verify-email")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void verifyEmail(@Valid @RequestBody VerifyEmailRequest request) {
        authService.verifyEmail(request);
    }

    /** Always answers 204, so nobody can find out who has an account. */
    @Operation(summary = "Email a new verification code. Same answer for every address")
    @PostMapping("/resend-code")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void resendCode(@Valid @RequestBody EmailRequest request) {
        authService.resendCode(request.email());
    }

    @Operation(summary = "Email a code for a new password. Same answer for every address")
    @PostMapping("/forgot-password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void forgotPassword(@Valid @RequestBody EmailRequest request) {
        authService.forgotPassword(request.email());
    }

    @Operation(summary = "Choose a new password with the code. Logs out all devices")
    @PostMapping("/reset-password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void resetPassword(@Valid @RequestBody ResetPasswordRequest request) {
        authService.resetPassword(request);
    }

    private ResponseEntity<LoginResponse> withCookie(IssuedTokens tokens) {
        return ResponseEntity.ok()
                .header(HttpHeaders.SET_COOKIE, refreshCookies.create(tokens.refreshToken()).toString())
                .body(tokens.response());
    }
}
