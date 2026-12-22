package com.example.crew.service;

import java.security.SecureRandom;
import java.util.Base64;
import org.springframework.stereotype.Component;

/** Makes long random invite codes that cannot be guessed. */
@Component
public class InviteCodeGenerator {

    private final SecureRandom random = new SecureRandom();

    public String newCode() {
        byte[] bytes = new byte[16];
        random.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes); // safe inside a link
    }
}
