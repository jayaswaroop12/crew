package com.example.crew.service;

import java.math.BigDecimal;
import java.text.NumberFormat;
import java.util.Locale;

/** Writes money the Indian way, for example ₹1,20,000.00. */
final class Money {

    private Money() {
    }

    static String format(BigDecimal amount) {
        return NumberFormat.getCurrencyInstance(Locale.of("en", "IN")).format(amount);
    }
}
