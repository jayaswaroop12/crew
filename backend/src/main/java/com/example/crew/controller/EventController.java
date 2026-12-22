package com.example.crew.controller;

import com.example.crew.dto.EventRequest;
import com.example.crew.dto.EventResponse;
import com.example.crew.security.CurrentUserId;
import com.example.crew.service.EventService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Endpoints for the events of one community. */
@Tag(name = "6. Events")
@RestController
@RequestMapping("/api/communities/{id}/events")
public class EventController {

    private final EventService eventService;

    public EventController(EventService eventService) {
        this.eventService = eventService;
    }

    @Operation(summary = "Create an event (owner, admin)")
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public EventResponse create(@PathVariable Long id, @CurrentUserId Long userId,
            @Valid @RequestBody EventRequest request) {
        return eventService.create(id, userId, request);
    }

    @Operation(summary = "List events by date (members)")
    @GetMapping
    public List<EventResponse> list(@PathVariable Long id, @CurrentUserId Long userId) {
        return eventService.list(id, userId);
    }

    @Operation(summary = "View an event (members)")
    @GetMapping("/{eventId}")
    public EventResponse get(@PathVariable Long id, @PathVariable Long eventId, @CurrentUserId Long userId) {
        return eventService.get(id, eventId, userId);
    }

    @Operation(summary = "Edit an event (owner, admin)")
    @PutMapping("/{eventId}")
    public EventResponse update(@PathVariable Long id, @PathVariable Long eventId, @CurrentUserId Long userId,
            @Valid @RequestBody EventRequest request) {
        return eventService.update(id, eventId, userId, request);
    }

    @Operation(summary = "Delete an event and its RSVPs (owner, admin)")
    @DeleteMapping("/{eventId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id, @PathVariable Long eventId, @CurrentUserId Long userId) {
        eventService.delete(id, eventId, userId);
    }
}
