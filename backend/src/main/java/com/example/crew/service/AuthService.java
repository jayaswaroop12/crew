package com.example.crew.service;

import com.example.crew.config.RateLimitProperties;
import com.example.crew.dto.LoginRequest;
import com.example.crew.dto.RegisterRequest;
import com.example.crew.dto.ResetPasswordRequest;
import com.example.crew.dto.UserResponse;
import com.example.crew.dto.VerifyEmailRequest;
import com.example.crew.entity.AuditEvent;
import com.example.crew.entity.User;
import com.example.crew.exception.EmailAlreadyUsedException;
import com.example.crew.exception.ForbiddenException;
import com.example.crew.exception.InvalidCredentialsException;
import com.example.crew.exception.InvalidFieldException;
import com.example.crew.exception.TooManyAttemptsException;
import com.example.crew.repository.UserRepository;
import com.example.crew.security.RateLimiter;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Locale;
import java.util.Optional;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Creates accounts, checks logins, and lets people prove their email or choose a new password. */
@Service
public class AuthService {

    private static final int BCRYPT_MAX_BYTES = 72;

    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final TokenService tokenService;
    private final RefreshTokenService refreshTokenService;
    private final EmailCodeService codes;
    private final AuditService audit;
    private final RateLimiter wrongPasswords;
    private final String dummyHash;

    public AuthService(UserRepository users, PasswordEncoder passwordEncoder, TokenService tokenService,
            RefreshTokenService refreshTokenService, EmailCodeService codes, AuditService audit,
            RateLimitProperties limits) {
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.tokenService = tokenService;
        this.refreshTokenService = refreshTokenService;
        this.codes = codes;
        this.audit = audit;
        this.wrongPasswords = new RateLimiter(limits.wrongPasswordsPerAccount(), Duration.ofMinutes(15));
        this.dummyHash = passwordEncoder.encode("not-a-real-password");
    }

    /** Creates a new account and emails a code. Only the BCrypt hash of the password is saved. */
    @Transactional
    public UserResponse register(RegisterRequest request) {
        checkNewPassword(request.password(), request.confirmPassword());
        String email = normalize(request.email());
        if (users.existsByEmail(email)) {
            throw new EmailAlreadyUsedException();
        }
        User user = new User(request.name().strip(), email, passwordEncoder.encode(request.password()));
        try {
            users.saveAndFlush(user);
        } catch (DataIntegrityViolationException ex) {
            // Two people registered the same email at the same moment. The database stopped the second one.
            throw new EmailAlreadyUsedException();
        }
        codes.send(user, CodePurpose.VERIFY_EMAIL);
        return UserResponse.from(user);
    }

    /** Checks email and password and returns an access token and a refresh token. */
    public IssuedTokens login(LoginRequest request) {
        String email = normalize(request.email());
        Optional<User> user = users.findByEmail(email);
        Long userId = user.map(User::getId).orElse(null);
        // Counted before the password check, so that many tries at the same moment cannot slip through
        requireTriesLeft(email, userId);
        // Compare with a dummy hash when the email is unknown, so both cases take the same time
        String hash = user.map(User::getPasswordHash).orElse(dummyHash);
        boolean passwordMatches = passwordEncoder.matches(request.password(), hash);
        if (user.isEmpty() || !passwordMatches) {
            audit.record(AuditEvent.LOGIN_FAILED, userId, user.isEmpty() ? "unknown email" : "wrong password");
            throw new InvalidCredentialsException("Invalid email or password");
        }
        wrongPasswords.giveBack(email); // only wrong passwords count
        // Checked after the password, so a stranger learns nothing about the account
        if (!user.get().isEmailVerified()) {
            audit.record(AuditEvent.LOGIN_FAILED, userId, "email not verified");
            throw new ForbiddenException("Please verify your email first");
        }
        audit.record(AuditEvent.LOGIN, userId, null);
        return new IssuedTokens(tokenService.createAccessToken(user.get()), refreshTokenService.create(user.get()));
    }

    /** Swaps a refresh token for a new pair of tokens. */
    public IssuedTokens refresh(String refreshToken) {
        RefreshTokenService.Rotation rotation = refreshTokenService.rotate(refreshToken);
        return new IssuedTokens(tokenService.createAccessToken(rotation.user()), rotation.newToken());
    }

    /** Cancels the refresh token. Doing it twice is harmless. */
    public void logout(String refreshToken) {
        refreshTokenService.revoke(refreshToken);
    }

    /** Marks the email as verified if the code is right. */
    // Normally an exception undoes all changes. Here the wrong try must stay counted.
    @Transactional(noRollbackFor = InvalidFieldException.class)
    public void verifyEmail(VerifyEmailRequest request) {
        requireCode(request.email(), CodePurpose.VERIFY_EMAIL, request.code()).verifyEmail();
    }

    /** Sends a new verification code. Never says whether the account exists. */
    @Transactional
    public void resendCode(String email) {
        users.findAndLock(normalize(email)).filter(user -> !user.isEmailVerified())
                .ifPresent(user -> codes.send(user, CodePurpose.VERIFY_EMAIL));
    }

    /** Sends a code for choosing a new password. Never says whether the account exists. */
    @Transactional
    public void forgotPassword(String email) {
        users.findAndLock(normalize(email)).ifPresent(user -> codes.send(user, CodePurpose.RESET_PASSWORD));
    }

    /** Saves a new password if the code is right, and logs out all devices. */
    @Transactional(noRollbackFor = InvalidFieldException.class)
    public void resetPassword(ResetPasswordRequest request) {
        // Checked before the code, so a typo does not use the code up
        checkNewPassword(request.password(), request.confirmPassword());
        User user = requireCode(request.email(), CodePurpose.RESET_PASSWORD, request.code());
        user.changePassword(passwordEncoder.encode(request.password()));
        user.verifyEmail(); // the code came by email, so the address is proven too
        refreshTokenService.deleteAll(user);
        wrongPasswords.reset(user.getEmail()); // a way out for someone who was blocked by a stranger's tries
        audit.record(AuditEvent.PASSWORD_RESET, user.getId(), null);
    }

    /** Protects one account even if the guesses come from many addresses. Unknown emails get the same answer. */
    private void requireTriesLeft(String email, Long userId) {
        Duration wait = wrongPasswords.tryOnce(email);
        if (!wait.isZero()) {
            if (wrongPasswords.isNewToReport(email)) {
                audit.record(AuditEvent.TOO_MANY_REQUESTS, userId, "limit: wrong passwords for one account");
            }
            throw new TooManyAttemptsException(
                    "Too many wrong passwords. Wait a few minutes or choose a new password.", wait);
        }
    }

    /** Gives the same error for a wrong code, an old code and an unknown email. */
    private User requireCode(String email, CodePurpose purpose, String code) {
        Optional<User> user = users.findAndLock(normalize(email));
        if (user.isEmpty() || !codes.use(user.get(), purpose, code)) {
            audit.record(AuditEvent.WRONG_EMAIL_CODE, user.map(User::getId).orElse(null), purpose.name());
            throw new InvalidFieldException("code",
                    "This code is wrong or has expired. Check it or ask for a new one.");
        }
        return user.get();
    }

    private static void checkNewPassword(String password, String confirmPassword) {
        if (!password.equals(confirmPassword)) {
            throw new InvalidFieldException("confirmPassword", "Passwords do not match");
        }
        // Letters outside English can use more than one byte each
        if (password.getBytes(StandardCharsets.UTF_8).length > BCRYPT_MAX_BYTES) {
            throw new InvalidFieldException("password", "Password is too long");
        }
    }

    private static String normalize(String email) {
        return email.strip().toLowerCase(Locale.ROOT);
    }
}
