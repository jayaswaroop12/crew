package com.example.crew.service;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.PriorityQueue;

/** Turns many debts into a few payments. */
final class DebtSimplifier {

    /** "from" should pay "to" this amount. */
    record Payment(Long from, Long to, BigDecimal amount) {
    }

    /** Someone who still has to pay or to receive this amount. */
    private record Open(Long user, BigDecimal amount) {
    }

    private static final Comparator<Open> LARGEST_FIRST =
            Comparator.comparing(Open::amount).reversed().thenComparing(Open::user);

    private DebtSimplifier() {
    }

    /**
     * The person who owes the most pays the person who gets the most. This is repeated until everyone is at zero.
     * Every payment brings at least one person to zero, so a group of 5 needs at most 4 payments.
     */
    static List<Payment> simplify(Map<Long, BigDecimal> balances) {
        PriorityQueue<Open> debtors = new PriorityQueue<>(LARGEST_FIRST);
        PriorityQueue<Open> creditors = new PriorityQueue<>(LARGEST_FIRST);
        balances.forEach((user, balance) -> {
            if (balance.signum() < 0) {
                debtors.add(new Open(user, balance.negate()));
            } else if (balance.signum() > 0) {
                creditors.add(new Open(user, balance));
            }
        });

        List<Payment> payments = new ArrayList<>();
        while (!debtors.isEmpty() && !creditors.isEmpty()) {
            Open debtor = debtors.poll();
            Open creditor = creditors.poll();
            BigDecimal amount = debtor.amount().min(creditor.amount());
            payments.add(new Payment(debtor.user(), creditor.user(), amount));
            addRest(debtors, debtor, amount);
            addRest(creditors, creditor, amount);
        }
        return payments;
    }

    private static void addRest(PriorityQueue<Open> queue, Open person, BigDecimal paid) {
        BigDecimal rest = person.amount().subtract(paid);
        if (rest.signum() > 0) {
            queue.add(new Open(person.user(), rest));
        }
    }
}
