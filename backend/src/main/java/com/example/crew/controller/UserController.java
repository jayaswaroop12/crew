package com.example.crew.controller;

import com.example.crew.dto.PollResponse;
import com.example.crew.dto.UpcomingEventResponse;
import com.example.crew.dto.UserResponse;
import com.example.crew.security.CurrentUserId;
import com.example.crew.service.EventService;
import com.example.crew.service.PollService;
import com.example.crew.service.UserService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Endpoints about the logged-in user. */
@Tag(name = "2. User")
@RestController
@RequestMapping("/api/me")
public class UserController {

    private final UserService userService;
    private final EventService eventService;
    private final PollService pollService;

    public UserController(UserService userService, EventService eventService, PollService pollService) {
        this.userService = userService;
        this.eventService = eventService;
        this.pollService = pollService;
    }

    @Operation(summary = "Show my own details")
    @GetMapping
    public UserResponse me(@CurrentUserId Long userId) {
        return userService.getCurrentUser(userId);
    }

    @Operation(summary = "List the upcoming events of all my communities")
    @GetMapping("/events")
    public List<UpcomingEventResponse> myUpcomingEvents(@CurrentUserId Long userId) {
        return eventService.listMyUpcoming(userId);
    }

    @Operation(summary = "List the polls of all my communities with results, the newest first")
    @GetMapping("/polls")
    public List<PollResponse> myPolls(@CurrentUserId Long userId) {
        return pollService.listMine(userId);
    }
}
