package com.example.crew.controller;

import com.example.crew.dto.UserResponse;
import com.example.crew.service.UserService;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Endpoints about the logged-in user. */
@RestController
@RequestMapping("/api/me")
public class UserController {

    private final UserService userService;

    public UserController(UserService userService) {
        this.userService = userService;
    }

    // Spring has already checked the token. Its "subject" is the user id.
    @GetMapping
    public UserResponse me(@AuthenticationPrincipal Jwt token) {
        return userService.getCurrentUser(Long.valueOf(token.getSubject()));
    }
}
