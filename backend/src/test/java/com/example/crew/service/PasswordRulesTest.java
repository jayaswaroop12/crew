package com.example.crew.service;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.example.crew.exception.InvalidFieldException;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** Checks which new passwords are refused because an attacker would try them first. */
class PasswordRulesTest {

    private static final String EMAIL = "asha.rao22@example.com";

    @ParameterizedTest
    @ValueSource(strings = {
            "password", "Password123!", "P@ssw0rd", "pa$$word1", "12345678", "22-01-2027", "9876543210", "!!!!????",
            "aaaaaaaa", "abababab", "qwerty123", "1q2w3e4r", "1qaz2wsx", "abcd1234", "Admin@123", "Welcome1",
            "123iloveyou", "crew2027", "India@123", " password ", "asha.rao22", "Asha.Rao99", "asha.rao22@example.com"})
    void refusesPasswordsThatAreEasyToGuess(String password) {
        assertThatThrownBy(() -> PasswordRules.check(password, password, EMAIL))
                .isInstanceOf(InvalidFieldException.class)
                .hasMessageStartingWith("This password is too easy to guess");
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "green-boat-7", "ourpassword-is-long", "kdj48sla", "monsoon trek mango", "7f3a9c1e2b", "Asha.Rao-treks",
            "\u0928\u092E\u0938\u094D\u0924\u0947\u0926\u094B\u0938\u094D\u0924", // Hindi for "hello friend"
            "\u043F\u0440\u0438\u0432\u0435\u0442-42"}) // Russian letters
    void acceptsOtherPasswordsInEveryLanguage(String password) {
        assertThatCode(() -> PasswordRules.check(password, password, EMAIL)).doesNotThrowAnyException();
    }
}
