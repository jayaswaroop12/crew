package com.example.crew.controller;

import com.example.crew.dto.ActivityPageResponse;
import com.example.crew.security.CurrentUserId;
import com.example.crew.service.ActivityService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Endpoint for the activity feed of one community. */
@Tag(name = "8. Activity")
@RestController
@RequestMapping("/api/communities/{id}/activity")
public class ActivityController {

    private final ActivityService activityService;

    public ActivityController(ActivityService activityService) {
        this.activityService = activityService;
    }

    @Operation(summary = "Recent actions, newest first, 20 per page (members)")
    @GetMapping
    public ActivityPageResponse list(@PathVariable Long id, @CurrentUserId Long userId,
            @RequestParam(defaultValue = "0") @Min(0) @Max(10_000) int page) {
        return activityService.list(id, userId, page);
    }
}
