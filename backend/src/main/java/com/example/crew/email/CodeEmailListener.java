package com.example.crew.email;

import com.example.crew.service.CodeCreatedEvent;
import com.example.crew.service.CodePurpose;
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
        boolean verify = event.purpose() == CodePurpose.VERIFY_EMAIL;
        String subject = verify ? "Verify your email for Crew" : "Reset your Crew password";
        String text = """
                Your code is %s

                %s It works for 15 minutes.
                Never share this code. If you did not ask for it, you can ignore this email.
                """.formatted(event.code(), verify
                        ? "Enter it in Crew to verify your email." : "Enter it in Crew to choose a new password.");
        try {
            emailSender.send(event.email(), subject, text);
        } catch (MailException ex) {
            log.error("Could not send an email. Check the MAIL_ settings in .env.", ex);
        }
    }
}
