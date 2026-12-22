package com.example.crew.controller;

import com.example.crew.dto.BalancesResponse;
import com.example.crew.dto.ExpenseRequest;
import com.example.crew.dto.ExpenseResponse;
import com.example.crew.dto.SettlementRequest;
import com.example.crew.dto.SettlementResponse;
import com.example.crew.security.CurrentUserId;
import com.example.crew.service.BalanceService;
import com.example.crew.service.ExpenseService;
import com.example.crew.service.SettlementService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Endpoints for the shared money of one community: expenses, balances and payments. */
@Tag(name = "9. Expenses")
@RestController
@RequestMapping("/api/communities/{id}")
public class ExpenseController {

    private final ExpenseService expenseService;
    private final BalanceService balanceService;
    private final SettlementService settlementService;

    public ExpenseController(ExpenseService expenseService, BalanceService balanceService,
            SettlementService settlementService) {
        this.expenseService = expenseService;
        this.balanceService = balanceService;
        this.settlementService = settlementService;
    }

    @Operation(summary = "Add an expense (members)")
    @PostMapping("/expenses")
    @ResponseStatus(HttpStatus.CREATED)
    public ExpenseResponse create(@PathVariable Long id, @CurrentUserId Long userId,
            @Valid @RequestBody ExpenseRequest request) {
        return expenseService.create(id, userId, request);
    }

    @Operation(summary = "List expenses, the newest day first (members)")
    @GetMapping("/expenses")
    public List<ExpenseResponse> list(@PathVariable Long id, @CurrentUserId Long userId) {
        return expenseService.list(id, userId);
    }

    @Operation(summary = "View an expense and everyone's share (members)")
    @GetMapping("/expenses/{expenseId}")
    public ExpenseResponse get(@PathVariable Long id, @PathVariable Long expenseId, @CurrentUserId Long userId) {
        return expenseService.get(id, expenseId, userId);
    }

    @Operation(summary = "Edit an expense (whoever added it, owner, admin)")
    @PutMapping("/expenses/{expenseId}")
    public ExpenseResponse update(@PathVariable Long id, @PathVariable Long expenseId, @CurrentUserId Long userId,
            @Valid @RequestBody ExpenseRequest request) {
        return expenseService.update(id, expenseId, userId, request);
    }

    @Operation(summary = "Delete an expense (whoever added it, owner, admin)")
    @DeleteMapping("/expenses/{expenseId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id, @PathVariable Long expenseId, @CurrentUserId Long userId) {
        expenseService.delete(id, expenseId, userId);
    }

    @Operation(summary = "Show all balances and suggested payments (members)")
    @GetMapping("/balances")
    public BalancesResponse balances(@PathVariable Long id, @CurrentUserId Long userId) {
        return balanceService.get(id, userId);
    }

    @Operation(summary = "List received payments, the newest first (members)")
    @GetMapping("/settlements")
    public List<SettlementResponse> settlements(@PathVariable Long id, @CurrentUserId Long userId) {
        return settlementService.list(id, userId);
    }

    @Operation(summary = "Mark a payment as received (the receiver)")
    @PostMapping("/settlements")
    @ResponseStatus(HttpStatus.CREATED)
    public SettlementResponse settle(@PathVariable Long id, @CurrentUserId Long userId,
            @Valid @RequestBody SettlementRequest request) {
        return settlementService.create(id, userId, request);
    }

    @Operation(summary = "Undo a received payment (the receiver)")
    @DeleteMapping("/settlements/{settlementId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void undo(@PathVariable Long id, @PathVariable Long settlementId, @CurrentUserId Long userId) {
        settlementService.undo(id, settlementId, userId);
    }
}
