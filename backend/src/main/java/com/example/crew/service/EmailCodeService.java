package com.example.crew.service;

import com.example.crew.entity.EmailCode;
import com.example.crew.entity.EmailVerificationToken;
import com.example.crew.entity.PasswordResetToken;
import com.example.crew.entity.User;
import com.example.crew.repository.EmailCodeRepository;
import com.example.crew.repository.EmailVerificationTokenRepository;
import com.example.crew.repository.PasswordResetTokenRepository;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.HexFormat;
import java.util.Optional;
import java.util.concurrent.TimeUnit;
import javax.crypto.Mac;
import javax.crypto.SecretKey;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Creates and checks the 6-digit codes that we send by email.
 * The caller must lock the user first, so that two requests cannot count the same try.
 */
@Service
public class EmailCodeService {

    static final Duration LIFETIME = Duration.ofMinutes(15);
    static final Duration PAUSE_BETWEEN_CODES = Duration.ofSeconds(60);
    static final int MAX_CODES_PER_HOUR = 5;

    private final EmailVerificationTokenRepository verificationTokens;
    private final PasswordResetTokenRepository resetTokens;
    private final ApplicationEventPublisher events;
    private final SecretKey key;
    private final SecureRandom random = new SecureRandom();

    public EmailCodeService(EmailVerificationTokenRepository verificationTokens,
            PasswordResetTokenRepository resetTokens, ApplicationEventPublisher events, SecretKey jwtKey) {
        this.verificationTokens = verificationTokens;
        this.resetTokens = resetTokens;
        this.events = events;
        this.key = jwtKey;
    }

    /**
     * Creates a code and emails it. Does nothing if the last code is less than a minute old, or after 5 codes
     * in one hour. Otherwise anyone could fill a stranger's inbox, or guess forever with fresh codes.
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public void send(User user, CodePurpose purpose) {
        Instant now = Instant.now();
        EmailCodeRepository<?> codes = codesFor(purpose);
        if (codes.countByUserIdAndCreatedAtAfter(user.getId(), now.minus(PAUSE_BETWEEN_CODES)) > 0
                || codes.countByUserIdAndCreatedAtAfter(user.getId(), now.minus(Duration.ofHours(1)))
                        >= MAX_CODES_PER_HOUR) {
            return;
        }
        String code = "%06d".formatted(random.nextInt(1_000_000));
        String hash = hash(user, purpose, code);
        switch (purpose) {
            case VERIFY_EMAIL ->
                    verificationTokens.save(new EmailVerificationToken(user, hash, now.plus(LIFETIME)));
            case RESET_PASSWORD -> resetTokens.save(new PasswordResetToken(user, hash, now.plus(LIFETIME)));
        }
        events.publishEvent(new CodeCreatedEvent(user.getEmail(), purpose, code));
    }

    /** Checks a code. Only the newest one counts. A correct code is deleted, so it works once. */
    @Transactional(propagation = Propagation.MANDATORY)
    public boolean use(User user, CodePurpose purpose, String code) {
        EmailCodeRepository<?> codes = codesFor(purpose);
        Optional<? extends EmailCode> newest = codes.findFirstByUserIdOrderByIdDesc(user.getId());
        if (newest.isEmpty() || !newest.get().isUsable(Instant.now())) {
            return false;
        }
        byte[] expected = newest.get().getCodeHash().getBytes(StandardCharsets.UTF_8);
        // isEqual always takes the same time, so the answer time gives no hint
        if (!MessageDigest.isEqual(expected, hash(user, purpose, code).getBytes(StandardCharsets.UTF_8))) {
            newest.get().countWrongTry(); // JPA saves this at the end of the transaction
            return false;
        }
        codes.deleteAllOfUser(user.getId());
        return true;
    }

    /** Deletes codes older than a day, two minutes after the start and then once a day. */
    @Scheduled(initialDelay = 2, fixedDelay = 24 * 60, timeUnit = TimeUnit.MINUTES)
    @Transactional
    public void deleteOld() {
        Instant yesterday = Instant.now().minus(Duration.ofDays(1));
        verificationTokens.deleteCreatedBefore(yesterday);
        resetTokens.deleteCreatedBefore(yesterday);
    }

    private EmailCodeRepository<?> codesFor(CodePurpose purpose) {
        return switch (purpose) {
            case VERIFY_EMAIL -> verificationTokens;
            case RESET_PASSWORD -> resetTokens;
        };
    }

    /**
     * HMAC: a hash mixed with our secret key. There are only a million possible codes, so a plain hash could
     * be guessed by trying them all. Without the key from .env that does not work.
     */
    private String hash(User user, CodePurpose purpose, String code) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(key);
            byte[] text = (purpose + ":" + user.getId() + ":" + code).getBytes(StandardCharsets.UTF_8);
            return HexFormat.of().formatHex(mac.doFinal(text));
        } catch (GeneralSecurityException ex) {
            throw new IllegalStateException("Every Java version has HmacSHA256", ex);
        }
    }
}
