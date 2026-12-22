package com.example.crew.dto;

import java.time.Instant;
import java.util.Map;

/**
 * The one JSON format used for every error.
 *
 * @param fieldErrors problems per input field, empty when the error is not about input
 */
public record ErrorResponse(Instant timestamp, int status, String error, String message, String path,
        Map<String, String> fieldErrors) {
}
