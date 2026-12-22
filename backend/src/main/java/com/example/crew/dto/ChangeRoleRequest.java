package com.example.crew.dto;

import com.example.crew.entity.CommunityRole;
import jakarta.validation.constraints.NotNull;

/** Input for promoting or demoting a member. */
public record ChangeRoleRequest(@NotNull(message = "Role is required") CommunityRole role) {
}
