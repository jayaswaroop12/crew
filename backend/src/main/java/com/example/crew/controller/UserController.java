package com.example.crew.controller;

import com.example.crew.dto.UserResponse;
import com.example.crew.security.CurrentUserId;
import com.example.crew.service.UserService;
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

    @GetMapping
    public UserResponse me(@CurrentUserId Long userId) {
        return userService.getCurrentUser(userId);
    }
}
