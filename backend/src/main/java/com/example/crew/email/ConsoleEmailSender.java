package com.example.crew.email;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

/** For development: prints the email in the backend terminal instead of sending it. */
@Component
@ConditionalOnProperty(name = "app.mail.mode", havingValue = "console")
public class ConsoleEmailSender implements EmailSender {

    private static final Logger log = LoggerFactory.getLogger(ConsoleEmailSender.class);

    public ConsoleEmailSender() {
        log.warn("MAIL_MODE=console: emails and their codes are printed here. Use smtp on a real website.");
    }

    @Override
    public void send(String to, String subject, String text) {
        log.info("\n----- EMAIL (not really sent) -----\nTo: {}\nSubject: {}\n\n{}\n----------", to, subject, text);
    }
}
