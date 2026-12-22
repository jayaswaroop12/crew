package com.example.crew.controller;

import com.example.crew.dto.PollRequest;
import com.example.crew.dto.PollResponse;
import com.example.crew.dto.VoteRequest;
import com.example.crew.security.CurrentUserId;
import com.example.crew.service.PollService;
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

/** Endpoints for the polls of one community. */
@Tag(name = "8. Polls")
@RestController
@RequestMapping("/api/communities/{id}/polls")
public class PollController {

    private final PollService pollService;

    public PollController(PollService pollService) {
        this.pollService = pollService;
    }

    @Operation(summary = "Create a poll (owner, admin)")
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public PollResponse create(@PathVariable Long id, @CurrentUserId Long userId,
            @Valid @RequestBody PollRequest request) {
        return pollService.create(id, userId, request);
    }

    @Operation(summary = "List polls with results, the newest first (members)")
    @GetMapping
    public List<PollResponse> list(@PathVariable Long id, @CurrentUserId Long userId) {
        return pollService.list(id, userId);
    }

    @Operation(summary = "View a poll; a named poll also shows who voted (members)")
    @GetMapping("/{pollId}")
    public PollResponse get(@PathVariable Long id, @PathVariable Long pollId, @CurrentUserId Long userId) {
        return pollService.get(id, pollId, userId);
    }

    @Operation(summary = "Edit a poll; after the first vote only the deadline (owner, admin)")
    @PutMapping("/{pollId}")
    public PollResponse update(@PathVariable Long id, @PathVariable Long pollId, @CurrentUserId Long userId,
            @Valid @RequestBody PollRequest request) {
        return pollService.update(id, pollId, userId, request);
    }

    @Operation(summary = "Delete a poll and its votes (owner, admin)")
    @DeleteMapping("/{pollId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id, @PathVariable Long pollId, @CurrentUserId Long userId) {
        pollService.delete(id, pollId, userId);
    }

    @Operation(summary = "Vote or change my vote until the deadline (members)")
    @PutMapping("/{pollId}/vote")
    public PollResponse vote(@PathVariable Long id, @PathVariable Long pollId, @CurrentUserId Long userId,
            @Valid @RequestBody VoteRequest request) {
        return pollService.vote(id, pollId, userId, request.optionIds());
    }
}
