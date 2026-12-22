package com.example.crew.dto;

import java.math.BigDecimal;
import java.util.List;

/** Who gets money, who owes money, and a few payments that would settle everything. */
public record BalancesResponse(List<PersonBalance> people, List<SuggestedPayment> payments) {

    /**
     * @param balance above zero: gets money back; below zero: owes money
     * @param left    true if this person is no longer a member
     */
    public record PersonBalance(Long userId, String name, BigDecimal balance, boolean left) {
    }

    /** @param mayConfirm true if the logged-in user may mark this payment as received */
    public record SuggestedPayment(Long fromUserId, String from, Long toUserId, String to, BigDecimal amount,
            boolean mayConfirm) {
    }
}
