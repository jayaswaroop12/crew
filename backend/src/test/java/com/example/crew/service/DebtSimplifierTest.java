package com.example.crew.service;

import static org.assertj.core.api.Assertions.assertThat;

import com.example.crew.service.DebtSimplifier.Payment;
import java.math.BigDecimal;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;
import org.junit.jupiter.api.Test;

/** Checks that the suggested payments really settle everything. */
class DebtSimplifierTest {

    @Test
    void largestDebtGoesToTheLargestCreditor() {
        assertThat(DebtSimplifier.simplify(Map.of(1L, money("700"), 2L, money("-500"), 3L, money("-300"),
                4L, money("100"), 5L, money("0"))))
                .containsExactly(new Payment(2L, 1L, money("500")), new Payment(3L, 1L, money("200")),
                        new Payment(3L, 4L, money("100")));
    }

    /** Ravi owes Asha and Asha owes Meena the same amount, so Ravi can pay Meena directly. */
    @Test
    void leavesOutThePersonInTheMiddle() {
        assertThat(DebtSimplifier.simplify(Map.of(1L, money("0"), 2L, money("-50"), 3L, money("50"))))
                .containsExactly(new Payment(2L, 3L, money("50")));
        assertThat(DebtSimplifier.simplify(Map.of())).isEmpty();
    }

    @Test
    void settlesRandomGroupsWithFewPayments() {
        Random random = new Random(2026);
        for (int round = 0; round < 2000; round++) {
            int people = random.nextInt(2, 12);
            Map<Long, BigDecimal> balances = new HashMap<>();
            BigDecimal sum = BigDecimal.ZERO;
            for (long user = 1; user < people; user++) {
                BigDecimal balance = BigDecimal.valueOf(random.nextLong(-100_000, 100_000), 2);
                balances.put(user, balance);
                sum = sum.add(balance);
            }
            balances.put((long) people, sum.negate());

            List<Payment> payments = DebtSimplifier.simplify(balances);

            assertThat(payments).hasSizeLessThan(people).allMatch(payment -> payment.amount().signum() > 0);
            for (Payment payment : payments) {
                balances.merge(payment.from(), payment.amount(), BigDecimal::add);
                balances.merge(payment.to(), payment.amount().negate(), BigDecimal::add);
            }
            assertThat(balances.values()).allMatch(balance -> balance.signum() == 0);
        }
    }

    private static BigDecimal money(String amount) {
        return new BigDecimal(amount);
    }
}
