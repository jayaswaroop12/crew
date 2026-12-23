package com.example.crew.security;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import io.github.bucket4j.Bucket;
import io.github.bucket4j.ConsumptionProbe;
import java.time.Duration;

/**
 * One rule such as "10 per minute". Every key (an address, a user or an email) has its own bucket of tokens.
 * Each try takes a token, and the bucket slowly fills up again.
 */
public class RateLimiter {

    private static final long MAX_KEYS = 100_000;

    private final int tries;
    private final Duration period;
    // Forgets a key after one quiet hour, so memory cannot fill up
    private final Cache<String, Bucket> buckets =
            Caffeine.newBuilder().expireAfterAccess(Duration.ofHours(1)).maximumSize(MAX_KEYS).build();
    private final Cache<String, Boolean> reported;

    public RateLimiter(int tries, Duration period) {
        this.tries = tries;
        this.period = period;
        this.reported = Caffeine.newBuilder().expireAfterWrite(period).maximumSize(MAX_KEYS).build();
    }

    /** Uses one try. Returns zero if it is allowed, or else how long to wait. */
    public Duration tryOnce(String key) {
        ConsumptionProbe probe = bucket(key).tryConsumeAndReturnRemaining(1);
        // One second more, so that nobody comes back a moment too early
        return probe.isConsumed() ? Duration.ZERO : Duration.ofNanos(probe.getNanosToWaitForRefill()).plusSeconds(1);
    }

    /** Gives one try back, because it turned out not to count. */
    public void giveBack(String key) {
        bucket(key).addTokens(1);
    }

    public void reset(String key) {
        buckets.invalidate(key);
    }

    /** True once per period and key. Otherwise an attacker could fill the audit log with blocked tries. */
    public boolean isNewToReport(String key) {
        return reported.asMap().putIfAbsent(key, true) == null;
    }

    private Bucket bucket(String key) {
        return buckets.get(key, unused -> Bucket.builder()
                .addLimit(rule -> rule.capacity(tries).refillGreedy(tries, period)).build());
    }
}
