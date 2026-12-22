package com.example.crew.controller;

import com.example.crew.dto.CommunityResponse;
import com.example.crew.dto.CreateCommunityRequest;
import com.example.crew.security.CurrentUserId;
import com.example.crew.service.CommunityService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Endpoints for creating, viewing and deleting communities. */
@Tag(name = "3. Communities")
@RestController
@RequestMapping("/api/communities")
public class CommunityController {

    private final CommunityService communityService;

    public CommunityController(CommunityService communityService) {
        this.communityService = communityService;
    }

    @Operation(summary = "Create a community (any user)")
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public CommunityResponse create(@CurrentUserId Long userId, @Valid @RequestBody CreateCommunityRequest request) {
        return communityService.create(userId, request);
    }

    @Operation(summary = "List my communities (any user)")
    @GetMapping
    public List<CommunityResponse> listMine(@CurrentUserId Long userId) {
        return communityService.listMine(userId);
    }

    // {id} in the address becomes the method parameter
    @Operation(summary = "View a community (members)")
    @GetMapping("/{id}")
    public CommunityResponse get(@PathVariable Long id, @CurrentUserId Long userId) {
        return communityService.get(id, userId);
    }

    @Operation(summary = "Delete a community and everything in it (owner)")
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id, @CurrentUserId Long userId) {
        communityService.delete(id, userId);
    }
}
