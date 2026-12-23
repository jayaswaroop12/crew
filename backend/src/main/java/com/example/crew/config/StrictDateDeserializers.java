package com.example.crew.config;

import java.time.DateTimeException;
import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.function.Function;
import org.springframework.boot.jackson.JacksonComponent;
import tools.jackson.core.JsonParser;
import tools.jackson.core.JsonToken;
import tools.jackson.databind.DeserializationContext;
import tools.jackson.databind.ValueDeserializer;

/**
 * Reads every date in every JSON request, and accepts only real dates with a year of four digits.
 * Without this, Jackson also takes a plain number as a date, and PostgreSQL cannot store the year 999999999.
 */
@JacksonComponent
public class StrictDateDeserializers {

    /** A day with a time and a time zone, for example 2027-01-10T09:00:00+05:30. */
    public static class Time extends ValueDeserializer<Instant> {
        @Override
        public Instant deserialize(JsonParser parser, DeserializationContext context) {
            return read(this, parser, context, text -> OffsetDateTime.parse(text).toInstant());
        }
    }

    /** A day without a time, for example 2027-01-10. */
    public static class Day extends ValueDeserializer<LocalDate> {
        @Override
        public LocalDate deserialize(JsonParser parser, DeserializationContext context) {
            return read(this, parser, context, LocalDate::parse);
        }
    }

    private static <T> T read(ValueDeserializer<T> reader, JsonParser parser, DeserializationContext context,
            Function<String, T> parse) {
        String text = parser.hasToken(JsonToken.VALUE_STRING) ? parser.getString() : "";
        if (Character.isDigit(text.isEmpty() ? ' ' : text.charAt(0))) { // "+" or "-" means a year outside 0 to 9999
            try {
                return parse.apply(text);
            } catch (DateTimeException ex) {
                // Not a real date, for example 30 February. The answer is the same as below.
            }
        }
        return context.reportInputMismatch(reader, "This is not a valid date");
    }
}
