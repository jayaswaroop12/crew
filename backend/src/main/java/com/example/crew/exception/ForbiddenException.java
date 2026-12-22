package com.example.crew.exception;

/** The user is logged in but is not allowed to do this (403). */
public class ForbiddenException extends RuntimeException {

    public ForbiddenException(String message) {
        super(message);
    }
}
