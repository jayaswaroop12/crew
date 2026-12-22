package com.example.crew.dto;

import com.example.crew.entity.Notification;
import com.example.crew.entity.NotificationType;
import java.time.Instant;

/** One notification. The type and targetId tell the website which page to open. */
public record NotificationResponse(Long id, NotificationType type, Long targetId, Long communityId,
        String communityName, String message, boolean read, Instant createdAt) {

    public static NotificationResponse from(Notification one) {
        return new NotificationResponse(one.getId(), one.getType(), one.getTargetId(), one.getCommunity().getId(),
                one.getCommunity().getName(), one.getMessage(), one.isRead(), one.getCreatedAt());
    }
}
