package com.example.crew.dto;

/**
 * JSON reply of the health endpoint.
 *
 * @param status   "UP" when everything works, otherwise "DOWN"
 * @param database "UP" when the database answers, otherwise "DOWN"
 */
public record HealthResponse(String status, String database) {
}
