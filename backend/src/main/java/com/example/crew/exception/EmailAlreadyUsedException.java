package com.example.crew.exception;

/** Someone tried to register with an email that already has an account (409). */
public class EmailAlreadyUsedException extends RuntimeException {

    public EmailAlreadyUsedException() {
        super("This email is already registered");
    }
}
