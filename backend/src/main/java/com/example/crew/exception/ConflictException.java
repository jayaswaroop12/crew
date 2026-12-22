package com.example.crew.exception;

/** The request does not fit the current data, such as joining twice (409). */
public class ConflictException extends RuntimeException {

    public ConflictException(String message) {
        super(message);
    }
}
