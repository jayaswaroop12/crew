package com.example.crew.config;

import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.Base64;
import org.junit.jupiter.api.Test;

class JwtConfigTest {

    @Test
    void refusesAShortSecret() {
        String shortSecret = Base64.getEncoder().encodeToString("only-31-bytes-long-only-31-byte".getBytes());

        assertThatThrownBy(() -> new JwtConfig().jwtKey(shortSecret))
                .isInstanceOf(IllegalStateException.class)
                .hasMessage("JWT_SECRET must have at least 32 random bytes");
    }
}
