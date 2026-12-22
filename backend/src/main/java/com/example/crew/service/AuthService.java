package com.example.crew.service;

import com.example.crew.dto.LoginRequest;
import com.example.crew.dto.RegisterRequest;
import com.example.crew.dto.UserResponse;
import com.example.crew.entity.User;
import com.example.crew.exception.EmailAlreadyUsedException;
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

/** Creates accounts and checks logins. */
@Service
public class AuthService {

    private static final int BCRYPT_MAX_BYTES = 72;

    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final TokenService tokenService;
    private final RefreshTokenService refreshTokenService;
    private final String dummyHash;

    public AuthService(UserRepository users, PasswordEncoder passwordEncoder, TokenService tokenService,
            RefreshTokenService refreshTokenService) {
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.tokenService = tokenService;
        this.refreshTokenService = refreshTokenService;
        this.dummyHash = passwordEncoder.encode("not-a-real-password");
    }

    /** Creates a new account. Only the BCrypt hash of the password is saved. */
    @Transactional
    public UserResponse register(RegisterRequest request) {
        if (!request.password().equals(request.confirmPassword())) {
            throw new InvalidFieldException("confirmPassword", "Passwords do not match");
        }
        // Letters outside English can use more than one byte each
        if (request.password().getBytes(StandardCharsets.UTF_8).length > BCRYPT_MAX_BYTES) {
            throw new InvalidFieldException("password", "Password is too long");
        }
        String email = normalize(request.email());
        if (users.existsByEmail(email)) {
            throw new EmailAlreadyUsedException();
        }
        User user = new User(request.name().strip(), email, passwordEncoder.encode(request.password()));
        try {
            return UserResponse.from(users.saveAndFlush(user));
        } catch (DataIntegrityViolationException ex) {
            // Two people registered the same email at the same moment. The database stopped the second one.
            throw new EmailAlreadyUsedException();
        }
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

    private static String normalize(String email) {
        return email.strip().toLowerCase(Locale.ROOT);
    }
}
