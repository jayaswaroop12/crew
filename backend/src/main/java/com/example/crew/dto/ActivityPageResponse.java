package com.example.crew.dto;

import java.util.List;

/** One page of the activity feed. */
public record ActivityPageResponse(List<ActivityResponse> items, int page, boolean hasMore) {
}
