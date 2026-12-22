package com.example.crew.email;

/** Sends an email. MAIL_MODE in .env decides which class does the work. */
public interface EmailSender {

    void send(String to, String subject, String text);
}
