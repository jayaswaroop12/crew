package com.example.crew.controller;

import com.example.crew.dto.CommunityResponse;
import com.example.crew.dto.CreateCommunityRequest;
import com.example.crew.security.CurrentUserId;
import com.example.crew.service.CommunityService;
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
@RestController
@RequestMapping("/api/communities")
public class CommunityController {

    private final CommunityService communityService;

    public CommunityController(CommunityService communityService) {
        this.communityService = communityService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public CommunityResponse create(@CurrentUserId Long userId, @Valid @RequestBody CreateCommunityRequest request) {
        return communityService.create(userId, request);
    }

    @GetMapping
    public List<CommunityResponse> listMine(@CurrentUserId Long userId) {
        return communityService.listMine(userId);
    }

    // {id} in the address becomes the method parameter
    @GetMapping("/{id}")
    public CommunityResponse get(@PathVariable Long id, @CurrentUserId Long userId) {
        return communityService.get(id, userId);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id, @CurrentUserId Long userId) {
        communityService.delete(id, userId);
    }
}
