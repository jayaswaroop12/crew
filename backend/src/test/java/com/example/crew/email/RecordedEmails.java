package com.example.crew.email;

import static java.util.concurrent.TimeUnit.SECONDS;
import static org.awaitility.Awaitility.await;

import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.context.annotation.Primary;

/** Keeps emails in a list instead of sending them, so tests can read the code like a person would. */
@Primary
public class RecordedEmails implements EmailSender {

    public record Email(String to, String subject, String text) {
    }

    private static final Pattern CODE = Pattern.compile("\\b\\d{6}\\b");
    private final List<Email> sent = new CopyOnWriteArrayList<>();

    @Override
    public void send(String to, String subject, String text) {
        sent.add(new Email(to, subject, text));
    }

    /** Emails are sent in the background, so this waits until the given number has arrived. */
    public Email waitForEmail(int number) {
        await().atMost(5, SECONDS).until(() -> sent.size() >= number);
        return sent.get(number - 1);
    }

    public String waitForCode(int number) {
        Matcher matcher = CODE.matcher(waitForEmail(number).text());
        if (!matcher.find()) {
            throw new AssertionError("The email has no 6-digit code");
        }
        return matcher.group();
    }

    public void clear() {
        sent.clear();
    }
}
