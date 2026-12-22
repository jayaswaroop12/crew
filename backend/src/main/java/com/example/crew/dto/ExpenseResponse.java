package com.example.crew.dto;

import com.example.crew.entity.Expense;
import com.example.crew.entity.SplitType;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;

/**
 * An expense with everyone's share.
 *
 * @param mayEdit true if the logged-in user may edit and delete it
 */
public record ExpenseResponse(Long id, String title, BigDecimal amount, Long paidById, String paidBy,
        LocalDate expenseDate, SplitType splitType, List<Share> shares, String createdBy, Instant createdAt,
        boolean mayEdit) {

    /** What one person has to carry. The percentage is null unless the expense is split by percentages. */
    public record Share(Long userId, String name, BigDecimal amount, BigDecimal percentage) {
    }

    public static ExpenseResponse from(Expense expense, boolean mayEdit) {
        List<Share> shares = expense.getSplits().stream()
                .map(split -> new Share(split.getUser().getId(), split.getUser().getName(), split.getAmount(),
                        split.getPercentage()))
                .sorted(Comparator.comparing(Share::name, String.CASE_INSENSITIVE_ORDER).thenComparing(Share::userId))
                .toList();
        return new ExpenseResponse(expense.getId(), expense.getTitle(), expense.getAmount(),
                expense.getPaidBy().getId(), expense.getPaidBy().getName(), expense.getExpenseDate(),
                expense.getSplitType(), shares, expense.getCreatedBy().getName(), expense.getCreatedAt(), mayEdit);
    }
}
