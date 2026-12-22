package com.example.crew.controller;

import com.example.crew.dto.NotificationPageResponse;
import com.example.crew.dto.UnreadCountResponse;
import com.example.crew.security.CurrentUserId;
import com.example.crew.service.NotificationService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Endpoints for my notifications. The user always comes from the token, never from the address. */
@Tag(name = "Notifications")
@RestController
@RequestMapping("/api/me/notifications")
public class NotificationController {

    private final NotificationService notificationService;

    public NotificationController(NotificationService notificationService) {
        this.notificationService = notificationService;
    }

    @Operation(summary = "List my notifications, newest first, 20 at a time. For more, send the last id as \"before\"")
    @GetMapping
    public NotificationPageResponse list(@CurrentUserId Long userId,
            @RequestParam(defaultValue = "false") boolean unread, @RequestParam(required = false) Long before) {
        return notificationService.list(userId, unread, before);
    }

    @Operation(summary = "Count my unread notifications")
    @GetMapping("/unread-count")
    public UnreadCountResponse countUnread(@CurrentUserId Long userId) {
        return new UnreadCountResponse(notificationService.countUnread(userId));
    }

    @Operation(summary = "Mark one of my notifications as read")
    @PutMapping("/{notificationId}/read")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void markRead(@PathVariable Long notificationId, @CurrentUserId Long userId) {
        notificationService.markRead(notificationId, userId);
    }

    @Operation(summary = "Mark all my notifications as read")
    @PutMapping("/read-all")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void markAllRead(@CurrentUserId Long userId) {
        notificationService.markAllRead(userId);
    }
}
