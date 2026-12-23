package com.example.crew.config;

import org.springframework.boot.jackson.JacksonComponent;
import tools.jackson.core.JsonParser;
import tools.jackson.databind.DeserializationContext;
import tools.jackson.databind.deser.jdk.StringDeserializer;

/**
 * Checks every text in every JSON request. Jackson uses this class whenever it reads a String.
 * It refuses invisible characters that no person types: PostgreSQL cannot store some of them,
 * and others can turn the direction of a text around to imitate another name.
 */
@JacksonComponent
public class SafeTextDeserializer extends StringDeserializer {

    @Override
    public String deserialize(JsonParser parser, DeserializationContext context) {
        String text = super.deserialize(parser, context);
        if (text != null && text.codePoints().anyMatch(SafeTextDeserializer::isForbidden)) {
            // The text itself is not in the message, because it may be a password
            return context.reportInputMismatch(this, "The text has a character that is not allowed");
        }
        return text;
    }

    private static boolean isForbidden(int character) {
        boolean control = Character.isISOControl(character) && "\t\n\r".indexOf(character) < 0;
        boolean halfEmoji = Character.getType(character) == Character.SURROGATE; // its other half is missing
        boolean changesDirection = (character >= 0x202A && character <= 0x202E)
                || (character >= 0x2066 && character <= 0x2069);
        return control || halfEmoji || changesDirection;
    }
}
