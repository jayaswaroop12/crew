package com.example.crew.controller;

import com.example.crew.dto.CommunityResponse;
import com.example.crew.dto.InviteCodeResponse;
import com.example.crew.dto.InvitePreviewResponse;
import com.example.crew.security.CurrentUserId;
import com.example.crew.service.InviteService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Endpoints for invite links. */
@Tag(name = "5. Invites")
@RestController
@RequestMapping("/api")
public class InviteController {

    private final InviteService inviteService;

    public InviteController(InviteService inviteService) {
        this.inviteService = inviteService;
    }

    @Operation(summary = "See the community name of an invite (any user)")
    @GetMapping("/invites/{code}")
    public InvitePreviewResponse preview(@PathVariable String code) {
        return inviteService.preview(code);
    }

    @Operation(summary = "Join with an invite code (any user)")
    @PostMapping("/invites/{code}/join")
    @ResponseStatus(HttpStatus.CREATED) // a new membership is created
    public CommunityResponse join(@PathVariable String code, @CurrentUserId Long userId) {
        return inviteService.join(code, userId);
    }

    @Operation(summary = "Replace the invite code (owner, admin)")
    @PostMapping("/communities/{id}/invite-code")
    public InviteCodeResponse regenerate(@PathVariable Long id, @CurrentUserId Long userId) {
        return inviteService.regenerate(id, userId);
    }
}
