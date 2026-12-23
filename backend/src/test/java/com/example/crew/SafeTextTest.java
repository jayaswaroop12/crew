package com.example.crew;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** Checks that invisible, harmful characters are refused in every text. The OWASP ZAP scan found this problem. */
class SafeTextTest extends CommunityTestBase {

    // In order: NUL, bell, half an emoji, two characters that turn the text direction around
    @ParameterizedTest
    @ValueSource(strings = {"\\u0000", "\\u0007", "\\ud83d", "\\u202e", "\\u2066"})
    void refusesHarmfulCharacters(String character) throws Exception {
        String poll = "{\"question\":\"Where?\",\"options\":[\"Goa\",\"Oo%sty\"],\"multipleChoice\":false,"
                + "\"anonymous\":false,\"deadline\":\"2099-01-10T09:00:00Z\"}";

        send("POST", "/api/communities", "{\"name\":\"Tre%skkers\"}".formatted(character), owner)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("The request body is missing or has an invalid value"));
        send("POST", fill("/api/communities/{id}/polls"), poll.formatted(character), owner) // a text inside a list
                .andExpect(status().isBadRequest());
        send("POST", "/api/auth/login", "{\"email\":\"a%s@example.com\",\"password\":\"x\"}".formatted(character), null)
                .andExpect(status().isBadRequest());
        assertThat(communities.count()).isEqualTo(1);
    }

    @Test
    void keepsOtherLanguagesEmojisAndNewLines() throws Exception {
        String name = "\u0928\u092E\u0938\u094D\u0924\u0947 \uD83D\uDC69\u200D\uD83D\uDC67 \u05E9\u05DC\u05D5\u05DD";

        send("POST", "/api/communities", "{\"name\":\"%s\",\"description\":\"One\\n\\tTwo\"}".formatted(name), owner)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.name").value(name))
                .andExpect(jsonPath("$.description").value("One\n\tTwo"));
    }
}
