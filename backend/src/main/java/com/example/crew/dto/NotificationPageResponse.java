package com.example.crew.dto;

import java.util.List;

/** Up to 20 notifications. For more, ask again with "before" set to the last id. */
public record NotificationPageResponse(List<NotificationResponse> items, boolean hasMore) {
}
