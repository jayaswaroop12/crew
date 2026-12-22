package com.example.crew.service;

import com.example.crew.dto.LoginRequest;
import com.example.crew.dto.RegisterRequest;
import com.example.crew.dto.ResetPasswordRequest;
import com.example.crew.dto.UserResponse;
import com.example.crew.dto.VerifyEmailRequest;
import com.example.crew.entity.User;
import com.example.crew.exception.EmailAlreadyUsedException;
import com.example.crew.exception.ForbiddenException;
import com.example.crew.exception.InvalidCredentialsException;
import com.example.crew.exception.InvalidFieldException;
import com.example.crew.repository.UserRepository;
import java.nio.charset.StandardCharsets;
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
    private final String dummyHash;

    public AuthService(UserRepository users, PasswordEncoder passwordEncoder, TokenService tokenService,
            RefreshTokenService refreshTokenService, EmailCodeService codes) {
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.tokenService = tokenService;
        this.refreshTokenService = refreshTokenService;
        this.codes = codes;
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
        Optional<User> user = users.findByEmail(normalize(request.email()));
        // Compare with a dummy hash when the email is unknown, so both cases take the same time
        String hash = user.map(User::getPasswordHash).orElse(dummyHash);
        boolean passwordMatches = passwordEncoder.matches(request.password(), hash);
        if (user.isEmpty() || !passwordMatches) {
            throw new InvalidCredentialsException("Invalid email or password");
        }
        // Checked after the password, so a stranger learns nothing about the account
        if (!user.get().isEmailVerified()) {
            throw new ForbiddenException("Please verify your email first");
        }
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
    }

    /** Gives the same error for a wrong code, an old code and an unknown email. */
    private User requireCode(String email, CodePurpose purpose, String code) {
        return users.findAndLock(normalize(email)).filter(user -> codes.use(user, purpose, code))
                .orElseThrow(() -> new InvalidFieldException("code",
                        "This code is wrong or has expired. Check it or ask for a new one."));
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
