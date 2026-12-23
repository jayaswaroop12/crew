package com.example.crew.exception;

import java.time.Duration;

/** Someone must wait before trying again. Becomes status 429. */
public class TooManyAttemptsException extends RuntimeException {

    private final Duration wait;

    public TooManyAttemptsException(String message, Duration wait) {
        super(message);
        this.wait = wait;
    }

    public Duration getWait() {
        return wait;
    }
}
