package com.example.crew.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.example.crew.dto.HealthResponse;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.jdbc.core.JdbcTemplate;

class HealthServiceTest {

    // A mock is a fake object, so this test does not need a real database
    private final JdbcTemplate jdbcTemplate = mock(JdbcTemplate.class);
    private final HealthService healthService = new HealthService(jdbcTemplate);

    @Test
    void reportsUpWhenDatabaseAnswers() {
        when(jdbcTemplate.queryForObject("SELECT 1", Integer.class)).thenReturn(1);

        assertThat(healthService.check()).isEqualTo(new HealthResponse("UP", "UP"));
    }

    @Test
    void reportsDownWhenDatabaseFails() {
        when(jdbcTemplate.queryForObject("SELECT 1", Integer.class))
                .thenThrow(new DataAccessResourceFailureException("no connection"));

        assertThat(healthService.check()).isEqualTo(new HealthResponse("DOWN", "DOWN"));
    }
}
