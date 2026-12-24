package com.example.crew.email;

import com.example.crew.service.CodeCreatedEvent;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.mail.MailException;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Emails a code after it is saved. The text never contains the user's name, because a stranger could type
 * an advertisement as a name and let us send it to anyone.
 */
@Component
public class CodeEmailListener {

    private static final Logger log = LoggerFactory.getLogger(CodeEmailListener.class);

    private final EmailSender emailSender;

    public CodeEmailListener(EmailSender emailSender) {
        this.emailSender = emailSender;
    }

    /**
     * Runs in the background (@Async), so nobody waits for the mail server, and the answer time does not
     * show whether an account exists.
     */
    @Async
    @TransactionalEventListener // waits until the code is really in the database
    public void send(CodeCreatedEvent event) {
        String text = """
                Your code is %s

                Enter it in Crew to choose a new password. It works for 15 minutes.
                Never share this code. If you did not ask for it, you can ignore this email.
                """.formatted(event.code());
        try {
            emailSender.send(event.email(), "Reset your Crew password", text);
        } catch (MailException ex) {
            log.error("Could not send an email. Check the MAIL_ settings in .env.", ex);
        }
    }
}
