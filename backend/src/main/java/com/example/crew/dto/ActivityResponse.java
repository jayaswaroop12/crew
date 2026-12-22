package com.example.crew.dto;

import com.example.crew.entity.ActivityLog;
import java.time.Instant;

/** One line of the feed. Shown as name + action, for example "Asha joined the community". */
public record ActivityResponse(Long id, String userName, String action, Instant createdAt) {

    public static ActivityResponse from(ActivityLog log) {
        return new ActivityResponse(log.getId(), log.getUser().getName(), log.getAction(), log.getCreatedAt());
    }
}
