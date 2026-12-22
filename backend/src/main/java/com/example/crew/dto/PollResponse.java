package com.example.crew.dto;

import java.time.Instant;
import java.util.List;

/**
 * A poll with its live results.
 *
 * @param voterCount  how many people voted; someone who chose three options counts once
 * @param myOptionIds what the logged-in user chose; empty if the user has not voted
 */
public record PollResponse(Long id, Long communityId, String communityName, String question, boolean multipleChoice,
        boolean anonymous, Instant deadline, String createdBy, Instant createdAt, long voterCount,
        List<OptionResult> options, List<Long> myOptionIds) {

    /** One option. The voters are null in lists and always null in anonymous polls. */
    public record OptionResult(Long id, String label, long votes, List<Voter> voters) {
    }

    /** Someone who chose an option in a named poll. */
    public record Voter(Long userId, String name) {
    }
}
