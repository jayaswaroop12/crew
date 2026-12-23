package com.example.crew.service;

import com.example.crew.entity.AuditEvent;
import com.example.crew.entity.RefreshToken;
import com.example.crew.entity.User;
import com.example.crew.exception.InvalidCredentialsException;
import com.example.crew.repository.RefreshTokenRepository;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.concurrent.TimeUnit;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Creates, swaps and cancels refresh tokens. Only their hashes are saved. */
@Service
public class RefreshTokenService {

    private static final Logger log = LoggerFactory.getLogger(RefreshTokenService.class);
    private static final int TOKEN_BYTES = 32;

    private final RefreshTokenRepository refreshTokens;
    private final AuditService audit;
    private final Duration lifetime;
    private final SecureRandom random = new SecureRandom();

    public RefreshTokenService(RefreshTokenRepository refreshTokens, AuditService audit,
            @Value("${app.jwt.refresh-token-lifetime}") Duration lifetime) {
        this.refreshTokens = refreshTokens;
        this.audit = audit;
        this.lifetime = lifetime;
    }

    /** Result of a swap: who the token belongs to, and the new token. */
    public record Rotation(User user, String newToken) {
    }

    /** Creates a token, saves its hash and returns the real token once. */
    @Transactional
    public String create(User user) {
        byte[] bytes = new byte[TOKEN_BYTES];
        random.nextBytes(bytes);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        refreshTokens.save(new RefreshToken(user, hash(token), Instant.now().plus(lifetime)));
        return token;
    }

    /**
     * Cancels the given token and creates a new one. A token that was already used may be stolen,
     * so then every refresh token of that user is cancelled.
     */
    // Normally an exception undoes all changes. Here the cancelling must be kept.
    @Transactional(noRollbackFor = InvalidCredentialsException.class)
    public Rotation rotate(String token) {
        if (token == null) {
            throw notLoggedIn();
        }
        RefreshToken saved = refreshTokens.findByTokenHash(hash(token)).orElseThrow(RefreshTokenService::notLoggedIn);
        if (!saved.isRevoked() && saved.getExpiresAt().isBefore(Instant.now())) {
            throw notLoggedIn();
        }
        User user = saved.getUser();
        if (refreshTokens.revokeIfActive(saved.getId()) == 0) {
            deleteAll(user);
            audit.record(AuditEvent.REFRESH_TOKEN_REUSED, user.getId(), "all sessions were cancelled");
            throw notLoggedIn();
        }
        return new Rotation(user, create(user));
    }

    /** Cancels one token. Unknown or missing tokens are ignored. */
    @Transactional
    public void revoke(String token) {
        if (token != null) {
            refreshTokens.findByTokenHash(hash(token))
                    .filter(saved -> refreshTokens.revokeIfActive(saved.getId()) == 1)
                    .ifPresent(saved -> audit.record(AuditEvent.LOGOUT, saved.getUser().getId(), null));
        }
    }

    /**
     * Ends the login on every device. The tokens are deleted and not only cancelled, because a cancelled token
     * that comes back looks stolen: an old phone would then end the new login too.
     */
    @Transactional
    public void deleteAll(User user) {
        refreshTokens.deleteAllOfUser(user.getId());
    }

    /** Deletes expired tokens one minute after the start, and then once a day. */
    @Scheduled(initialDelay = 1, fixedDelay = 24 * 60, timeUnit = TimeUnit.MINUTES)
    @Transactional
    public void deleteExpired() {
        int deleted = refreshTokens.deleteExpiredBefore(Instant.now());
        log.info("Deleted {} expired refresh tokens", deleted);
    }

    /** SHA-256 as 64 hex characters. */
    static String hash(String token) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("Every Java version has SHA-256", ex);
        }
    }

    private static InvalidCredentialsException notLoggedIn() {
        return new InvalidCredentialsException("Please log in to continue");
    }
}
