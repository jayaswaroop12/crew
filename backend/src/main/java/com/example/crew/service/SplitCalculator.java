package com.example.crew.service;

import com.example.crew.entity.SplitType;
import com.example.crew.exception.InvalidFieldException;
import java.math.BigDecimal;
import java.util.Comparator;
import java.util.Map;
import java.util.TreeMap;

/** Works out each person's share, so that all shares together are exactly the total. */
final class SplitCalculator {

    private static final BigDecimal HUNDRED = new BigDecimal("100");

    private SplitCalculator() {
    }

    /**
     * @param values user id and the typed rupees (EXACT) or percentage (PERCENT); EQUAL ignores the values
     * @return user id and share in rupees, sorted by user id
     */
    static Map<Long, BigDecimal> split(BigDecimal amount, SplitType type, Map<Long, BigDecimal> values) {
        if (type != SplitType.EQUAL && values.containsValue(null)) {
            throw new InvalidFieldException("shares", "Enter a value for every person");
        }
        return switch (type) {
            case EXACT -> {
                requireSum(values, amount, "The shares must add up to " + Money.format(amount));
                yield new TreeMap<>(values);
            }
            case PERCENT -> {
                requireSum(values, HUNDRED, "The percentages must add up to 100");
                Map<Long, Long> weights = new TreeMap<>();
                values.forEach((user, percentage) -> weights.put(user, toHundredths(percentage)));
                yield divide(amount, weights, 10_000);
            }
            case EQUAL -> {
                Map<Long, Long> weights = new TreeMap<>();
                values.keySet().forEach(user -> weights.put(user, 1L));
                yield divide(amount, weights, weights.size());
            }
        };
    }

    /**
     * Counts in paise (100 paise are 1 rupee) and rounds every share down. A few paise are then left over.
     * They go to the people who lost the most by rounding: 100 rupees for three people are 33.34, 33.33 and 33.33.
     */
    private static Map<Long, BigDecimal> divide(BigDecimal amount, Map<Long, Long> weights, long totalWeight) {
        long total = toHundredths(amount);
        Map<Long, Long> paise = new TreeMap<>();
        Map<Long, Long> lost = new TreeMap<>();
        weights.forEach((user, weight) -> {
            paise.put(user, total * weight / totalWeight);
            lost.put(user, total * weight % totalWeight);
        });
        long left = total - paise.values().stream().mapToLong(Long::longValue).sum();
        lost.keySet().stream()
                .sorted(Comparator.<Long, Long>comparing(lost::get).reversed().thenComparing(Comparator.naturalOrder()))
                .limit(left)
                .forEach(user -> paise.merge(user, 1L, Long::sum));

        Map<Long, BigDecimal> shares = new TreeMap<>();
        paise.forEach((user, share) -> shares.put(user, BigDecimal.valueOf(share, 2)));
        return shares;
    }

    private static long toHundredths(BigDecimal value) {
        return value.movePointRight(2).longValueExact();
    }

    private static void requireSum(Map<Long, BigDecimal> values, BigDecimal expected, String message) {
        // compareTo and not equals, because equals says that 100 and 100.00 are different
        if (values.values().stream().reduce(BigDecimal.ZERO, BigDecimal::add).compareTo(expected) != 0) {
            throw new InvalidFieldException("shares", message);
        }
    }
}
