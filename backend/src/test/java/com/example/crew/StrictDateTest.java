package com.example.crew;

import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** Checks that only real dates such as 2027-01-10 are accepted. The OWASP ZAP scan sent a plain number as a date. */
class StrictDateTest extends CommunityTestBase {

    private static final String EVENT = "{\"title\":\"Trek\",\"venue\":\"Hill\",\"eventDate\":%s}";
    private static final String EXPENSE = "{\"title\":\"Tea\",\"amount\":10,\"paidById\":%d,\"expenseDate\":%s,"
            + "\"splitType\":\"EQUAL\",\"shares\":[{\"userId\":%d}]}";

    @ParameterizedTest
    @ValueSource(strings = {"20000000000", "\"20000000000\"", "\"+999999999-01-01T00:00:00Z\"", "\"tomorrow\"",
            "\"2099-02-30T10:00:00Z\""})
    void refusesATimeThatIsNotARealOne(String time) throws Exception {
        send("POST", fill("/api/communities/{id}/events"), EVENT.formatted(time), owner)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("The request body is missing or has an invalid value"));
    }

    @ParameterizedTest
    @ValueSource(strings = {"12000", "\"12000\"", "\"-999999-01-01\"", "\"2026-02-30\""})
    void refusesADayThatIsNotARealOne(String day) throws Exception {
        send("POST", fill("/api/communities/{id}/expenses"),
                EXPENSE.formatted(owner.getId(), day, owner.getId()), owner)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("The request body is missing or has an invalid value"));
    }

    @Test
    void acceptsRealDates() throws Exception {
        send("POST", fill("/api/communities/{id}/events"), EVENT.formatted("\"2099-01-10T09:00:00+05:30\""), owner)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.eventDate").value("2099-01-10T03:30:00Z"));
        send("POST", fill("/api/communities/{id}/expenses"),
                EXPENSE.formatted(owner.getId(), "\"2024-02-29\"", owner.getId()), owner)
                .andExpect(status().isCreated());
    }
}
