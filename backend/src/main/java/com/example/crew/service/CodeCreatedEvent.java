package com.example.crew.service;

/** Announces inside the app that a new code must be emailed. */
public record CodeCreatedEvent(String email, CodePurpose purpose, String code) {

    /** Keeps the code out of log files. */
    @Override
    public String toString() {
        return "CodeCreatedEvent[" + purpose + "]";
    }
}
