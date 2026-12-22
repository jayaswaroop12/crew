package com.example.crew.email;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;

import com.example.crew.service.CodeCreatedEvent;
import com.example.crew.service.CodePurpose;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.mail.MailSendException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;

/** Checks the choice between console and Gmail. No real email is sent. */
class EmailSenderTest {

    private final JavaMailSender gmail = mock(JavaMailSender.class);
    private final ApplicationContextRunner app = new ApplicationContextRunner()
            .withBean(JavaMailSender.class, () -> gmail)
            .withUserConfiguration(ConsoleEmailSender.class, SmtpEmailSender.class);

    @Test
    void consoleModeNeverUsesGmail() {
        app.withPropertyValues("app.mail.mode=console").run(context ->
                assertThat(context).hasSingleBean(EmailSender.class).hasSingleBean(ConsoleEmailSender.class));
    }

    @Test
    void smtpModeSendsThroughGmail() {
        app.withPropertyValues("app.mail.mode=smtp", "spring.mail.username=crew@example.com",
                "spring.mail.password=not-real").run(context -> {
                    context.getBean(EmailSender.class).send("asha@example.com", "Hello", "Text");

                    ArgumentCaptor<SimpleMailMessage> message = ArgumentCaptor.forClass(SimpleMailMessage.class);
                    verify(gmail).send(message.capture());
                    assertThat(message.getValue().getFrom()).isEqualTo("crew@example.com");
                    assertThat(message.getValue().getTo()).containsExactly("asha@example.com");
                    assertThat(message.getValue().getSubject()).isEqualTo("Hello");
                    assertThat(message.getValue().getText()).isEqualTo("Text");
                });
    }

    @Test
    void smtpModeWithoutPasswordStopsTheStartWithAClearMessage() {
        app.withPropertyValues("app.mail.mode=smtp", "spring.mail.username=crew@example.com", "spring.mail.password=")
                .run(context -> assertThat(context.getStartupFailure()).rootCause()
                        .hasMessage("MAIL_MODE=smtp needs MAIL_USERNAME and MAIL_PASSWORD in .env"));
    }

    @Test
    void aBrokenMailServerDoesNotBreakTheApp() {
        EmailSender broken = mock(EmailSender.class);
        doThrow(new MailSendException("no connection")).when(broken).send(any(), any(), any());

        assertThatCode(() -> new CodeEmailListener(broken)
                .send(new CodeCreatedEvent("asha@example.com", CodePurpose.VERIFY_EMAIL, "123456")))
                .doesNotThrowAnyException();
    }

    @Test
    void logFilesNeverShowTheCode() {
        assertThat(new CodeCreatedEvent("asha@example.com", CodePurpose.RESET_PASSWORD, "123456").toString())
                .doesNotContain("123456");
    }
}
