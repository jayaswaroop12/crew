package com.example.crew.exception;

/** The user could not be identified (401). The message must not reveal what was wrong. */
public class InvalidCredentialsException extends RuntimeException {

    public InvalidCredentialsException(String message) {
        super(message);
    }
}
