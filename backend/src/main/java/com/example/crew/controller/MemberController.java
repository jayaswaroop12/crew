package com.example.crew.controller;

import com.example.crew.dto.ChangeRoleRequest;
import com.example.crew.dto.MemberResponse;
import com.example.crew.security.CurrentUserId;
import com.example.crew.service.MemberService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Endpoints for the members of one community. */
@Tag(name = "4. Members")
@RestController
@RequestMapping("/api/communities/{id}/members")
public class MemberController {

    private final MemberService memberService;

    public MemberController(MemberService memberService) {
        this.memberService = memberService;
    }

    @Operation(summary = "List members (members)")
    @GetMapping
    public List<MemberResponse> list(@PathVariable Long id, @CurrentUserId Long userId) {
        return memberService.list(id, userId);
    }

    @Operation(summary = "Promote or demote a member (owner)")
    @PatchMapping("/{memberId}")
    public MemberResponse changeRole(@PathVariable Long id, @PathVariable Long memberId, @CurrentUserId Long userId,
            @Valid @RequestBody ChangeRoleRequest request) {
        return memberService.changeRole(id, userId, memberId, request.role());
    }

    @Operation(summary = "Remove a member (owner, admin)")
    @DeleteMapping("/{memberId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void remove(@PathVariable Long id, @PathVariable Long memberId, @CurrentUserId Long userId) {
        memberService.remove(id, userId, memberId);
    }

    @Operation(summary = "Leave the community (admin, member)")
    @DeleteMapping("/me")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void leave(@PathVariable Long id, @CurrentUserId Long userId) {
        memberService.leave(id, userId);
    }
}
