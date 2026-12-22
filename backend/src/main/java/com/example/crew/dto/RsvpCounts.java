package com.example.crew.dto;

/** How many people gave each answer. */
public record RsvpCounts(long going, long maybe, long notGoing) {
}
