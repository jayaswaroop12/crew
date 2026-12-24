package com.example.crew.service;

import com.example.crew.exception.InvalidFieldException;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.Set;

/** Rules for a new password. Old passwords keep working, because only registering and resetting use this class. */
final class PasswordRules {

    private static final int BCRYPT_MAX_BYTES = 72;

    /** The words that attackers try first. "Password123!" also counts, see {@link #simplify}. */
    private static final Set<String> COMMON = Set.of(
            "password", "passwort", "passcode", "mypassword", "newpassword", "secret", "letmein", "welcome", "login",
            "admin", "administrator", "root", "user", "guest", "test", "testing", "demo", "default", "changeme", "crew",
            "qwerty", "qwertyuiop", "qwertyui", "asdf", "asdfgh", "asdfghjkl", "zxcvbn", "zxcvbnm", "qazwsx", "qwer",
            "abc", "abcd", "abcde", "abcdef", "abcdefg", "abcdefgh", "abcdefghi", "a", "aa", "q", "qq", "pass",
            "1q2w3e4r", "1q2w3e4r5t", "q1w2e3r4", "1qaz2wsx", "zaq12wsx", "qwe123qwe", "abc123abc", "trustno",
            "iloveyou", "loveyou", "lovely", "love", "princess", "sunshine", "football", "baseball", "basketball",
            "cricket", "superman", "batman", "spiderman", "pokemon", "dragon", "monkey", "shadow", "master", "michael",
            "jennifer", "jordan", "charlie", "computer", "internet", "samsung", "google", "facebook", "instagram",
            "whatever", "starwars", "freedom", "hello", "hellohello", "india", "krishna", "ganesh", "omsairam",
            "sairam", "jaihind", "mumbai", "bangalore", "hyderabad", "chennai", "delhi");

    private PasswordRules() {
    }

    /** Stops with a message for the form if the password cannot be used. */
    static void check(String password, String confirmPassword, String email) {
        if (!password.equals(confirmPassword)) {
            throw new InvalidFieldException("confirmPassword", "Passwords do not match");
        }
        // Letters outside English can use more than one byte each
        if (password.getBytes(StandardCharsets.UTF_8).length > BCRYPT_MAX_BYTES) {
            throw new InvalidFieldException("password", "Password is too long");
        }
        if (isEasyToGuess(password, email)) {
            throw new InvalidFieldException("password", "This password is too easy to guess. Try a few random words.");
        }
    }

    private static boolean isEasyToGuess(String password, String email) {
        String lower = password.strip().toLowerCase(Locale.ROOT);
        String word = simplify(lower);
        String mailbox = email.strip().toLowerCase(Locale.ROOT).split("@", 2)[0];
        return word.isEmpty() // only digits and signs, such as a birthday or a phone number
                || lower.chars().distinct().count() < 4 // such as "aaaabbbb"
                || COMMON.contains(lower) || COMMON.contains(word)
                || lower.equals(email.strip().toLowerCase(Locale.ROOT))
                || lower.equals(mailbox) || word.equals(simplify(mailbox));
    }

    /** "P@ssw0rd123!" becomes "password": no digits and signs around the word, and no signs that replace letters. */
    private static String simplify(String text) {
        return text.replaceAll("^[^\\p{L}\\p{M}]+(?=\\p{L})|[^\\p{L}\\p{M}]+$", "") // letters of every language stay
                .replace('@', 'a').replace('4', 'a').replace('0', 'o').replace('3', 'e')
                .replace('1', 'i').replace('$', 's').replace('5', 's');
    }
}
