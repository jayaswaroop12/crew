package com.example.crew.service;

import com.example.crew.dto.HealthResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

/** Checks whether the application and its database are working. */
@Service
public class HealthService {

    private static final Logger log = LoggerFactory.getLogger(HealthService.class);

    private final JdbcTemplate jdbcTemplate;

    // Dependency injection: Spring creates the JdbcTemplate and passes it in here
    public HealthService(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    /** Runs a tiny query to see if the database answers. */
    public HealthResponse check() {
        try {
            jdbcTemplate.queryForObject("SELECT 1", Integer.class);
            return new HealthResponse("UP", "UP");
        } catch (DataAccessException ex) {
            // Details go to the server log only, never to the user
            log.error("Database health check failed", ex);
            return new HealthResponse("DOWN", "DOWN");
        }
    }
}
