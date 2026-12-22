package com.example.crew.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.example.crew.entity.SplitType;
import com.example.crew.exception.InvalidFieldException;
import java.math.BigDecimal;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;
import org.junit.jupiter.api.Test;

/** Checks the rounding. No database is needed, because this is only arithmetic. */
class SplitCalculatorTest {

    @Test
    void givesLeftOverPaiseToTheFirstPeople() {
        assertThat(split("100", SplitType.EQUAL, null, null, null)).containsExactly("33.34", "33.33", "33.33");
        assertThat(split("0.02", SplitType.EQUAL, null, null, null)).containsExactly("0.01", "0.01", "0.00");
        assertThat(split("1500.50", SplitType.EQUAL, null, null)).containsExactly("750.25", "750.25");
        assertThat(split("9999999999.99", SplitType.EQUAL, "7")).containsExactly("9999999999.99"); // value ignored
    }

    @Test
    void splitsByPercentages() {
        assertThat(split("200", SplitType.PERCENT, "50", "30", "20")).containsExactly("100.00", "60.00", "40.00");
        assertThat(split("0.99", SplitType.PERCENT, "33.33", "33.33", "33.34"))
                .containsExactly("0.33", "0.33", "0.33");
        assertThat(split("9999999999.99", SplitType.PERCENT, "99.99", "0.01"))
                .containsExactly("9998999999.99", "1000000.00");
    }

    @Test
    void acceptsExactAmountsOnlyIfTheyAddUp() {
        assertThat(split("100", SplitType.EXACT, "70.5", "29.50")).containsExactly("70.5", "29.50");

        assertRefused("100", SplitType.EXACT, "The shares must add up to ₹100.00", "70", "29.99");
        assertRefused("100", SplitType.PERCENT, "The percentages must add up to 100", "50", "50.01");
        assertRefused("100", SplitType.EXACT, "Enter a value for every person", "100", null);
        assertRefused("100", SplitType.PERCENT, "Enter a value for every person", null, "100");
    }

    /** Tries 5,000 random expenses, always the same ones because of the fixed seed. */
    @Test
    void neverLosesAPaisa() {
        Random random = new Random(2026);
        for (int round = 0; round < 5000; round++) {
            BigDecimal amount = BigDecimal.valueOf(random.nextLong(1, 100_000_000), 2);
            int people = random.nextInt(1, 12);
            boolean equal = random.nextBoolean();
            Map<Long, BigDecimal> values = new HashMap<>();
            int left = 10_000;
            for (long user = 1; user <= people; user++) {
                int part = user == people ? left : random.nextInt(1, left - (int) (people - user));
                left -= part;
                values.put(user, BigDecimal.valueOf(part, 2));
            }

            var shares = SplitCalculator.split(amount, equal ? SplitType.EQUAL : SplitType.PERCENT, values).values();

            assertThat(shares).hasSize(people).allMatch(share -> share.signum() >= 0);
            assertThat(shares.stream().reduce(BigDecimal.ZERO, BigDecimal::add)).isEqualByComparingTo(amount);
        }
    }

    private static List<String> split(String amount, SplitType type, String... values) {
        Map<Long, BigDecimal> byUser = new HashMap<>();
        for (int i = 0; i < values.length; i++) {
            byUser.put((long) i + 1, values[i] == null ? null : new BigDecimal(values[i]));
        }
        return SplitCalculator.split(new BigDecimal(amount), type, byUser).values().stream()
                .map(BigDecimal::toPlainString).toList();
    }

    private static void assertRefused(String amount, SplitType type, String message, String... values) {
        assertThatThrownBy(() -> split(amount, type, values))
                .isInstanceOf(InvalidFieldException.class).hasMessage(message);
    }
}
