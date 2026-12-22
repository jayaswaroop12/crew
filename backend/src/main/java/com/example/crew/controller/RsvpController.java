package com.example.crew.controller;

import com.example.crew.dto.EventResponse;
import com.example.crew.dto.RsvpRequest;
import com.example.crew.dto.RsvpResponse;
import com.example.crew.security.CurrentUserId;
import com.example.crew.service.RsvpService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Endpoints for answering an event. */
@Tag(name = "7. RSVPs")
@RestController
@RequestMapping("/api/communities/{id}/events/{eventId}")
public class RsvpController {

    private final RsvpService rsvpService;

    public RsvpController(RsvpService rsvpService) {
        this.rsvpService = rsvpService;
    }

    @Operation(summary = "Give or change my answer (members)")
    @PutMapping("/rsvp")
    public EventResponse answer(@PathVariable Long id, @PathVariable Long eventId, @CurrentUserId Long userId,
            @Valid @RequestBody RsvpRequest request) {
        return rsvpService.answer(id, eventId, userId, request.status());
    }

    @Operation(summary = "See who answered what (members)")
    @GetMapping("/rsvps")
    public List<RsvpResponse> list(@PathVariable Long id, @PathVariable Long eventId, @CurrentUserId Long userId) {
        return rsvpService.list(id, eventId, userId);
    }
}
