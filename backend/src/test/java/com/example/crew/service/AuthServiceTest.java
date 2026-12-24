package com.example.crew.service;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.example.crew.config.RateLimitProperties;
import com.example.crew.dto.LoginRequest;
import com.example.crew.dto.RegisterRequest;
import com.example.crew.exception.EmailAlreadyUsedException;
import com.example.crew.exception.InvalidCredentialsException;
import com.example.crew.exception.InvalidFieldException;
import com.example.crew.repository.UserRepository;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.crypto.password.PasswordEncoder;

/** Cases that are hard to create with real requests. */
class AuthServiceTest {

    private final UserRepository users = mock(UserRepository.class);
    private final PasswordEncoder passwordEncoder = mock(PasswordEncoder.class);
    private final TokenService tokenService = mock(TokenService.class);
    private final RefreshTokenService refreshTokenService = mock(RefreshTokenService.class);
    private final EmailCodeService codes = mock(EmailCodeService.class);
    private AuthService authService;

    @BeforeEach
    void setUp() {
        when(passwordEncoder.encode(any())).thenReturn("dummy-hash");
        authService = new AuthService(users, passwordEncoder, tokenService, refreshTokenService, codes,
                mock(AuditService.class), new RateLimitProperties(1, 1, 1, 1, 1, 10, 1));
    }

    @Test
    void reportsEmailUsedWhenTwoPeopleRegisterAtTheSameMoment() {
        when(users.existsByEmail("asha@example.com")).thenReturn(false);
        when(users.saveAndFlush(any())).thenThrow(new DataIntegrityViolationException("duplicate"));

        assertThatThrownBy(() -> authService.register(
                new RegisterRequest("Asha", "asha@example.com", "green-boat-7", "green-boat-7")))
                .isInstanceOf(EmailAlreadyUsedException.class);
        verifyNoInteractions(codes);
    }

    @Test
    void rejectsPasswordThatIsTooManyBytes() {
        String password = "\u0905".repeat(30); // 30 Hindi letters = 90 bytes

        assertThatThrownBy(() -> authService.register(
                new RegisterRequest("Asha", "asha@example.com", password, password)))
                .isInstanceOf(InvalidFieldException.class)
                .hasMessage("Password is too long");
        verifyNoInteractions(users);
    }

    @Test
    void stillComparesAHashWhenEmailIsUnknown() {
        when(users.findByEmail("nobody@example.com")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> authService.login(new LoginRequest("nobody@example.com", "green-boat-7")))
                .isInstanceOf(InvalidCredentialsException.class);
        verify(passwordEncoder).matches(eq("green-boat-7"), eq("dummy-hash"));
        verifyNoInteractions(tokenService, refreshTokenService);
    }
}
