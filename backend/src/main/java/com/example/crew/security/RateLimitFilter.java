package com.example.crew.security;

import com.example.crew.config.RateLimitProperties;
import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import io.github.bucket4j.Bucket;
import io.github.bucket4j.ConsumptionProbe;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.Duration;
import java.util.List;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher;
import org.springframework.security.web.util.matcher.RequestMatcher;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Slows down guessing of passwords and codes. Each IP address gets a "bucket" of requests per endpoint
 * that refills over time. An empty bucket means 429.
 */
public class RateLimitFilter extends OncePerRequestFilter {

    private record Limit(String name, RequestMatcher matcher, int requests, Duration period) {
    }

    private final List<Limit> limits;
    private final ErrorResponseWriter errorWriter;

    // Forgets an address after one quiet hour, so memory cannot fill up
    private final Cache<String, Bucket> buckets = Caffeine.newBuilder()
            .expireAfterAccess(Duration.ofHours(1))
            .maximumSize(100_000)
            .build();

    public RateLimitFilter(RateLimitProperties properties, ErrorResponseWriter errorWriter) {
        this.errorWriter = errorWriter;
        this.limits = List.of(
                limit("login", properties.loginPerMinute(), Duration.ofMinutes(1)),
                limit("register", properties.registerPerHour(), Duration.ofHours(1)),
                limit("refresh", properties.refreshPerMinute(), Duration.ofMinutes(1)),
                limit("verify-email", properties.checkCodePerMinute(), Duration.ofMinutes(1)),
                limit("reset-password", properties.checkCodePerMinute(), Duration.ofMinutes(1)),
                limit("resend-code", properties.sendCodePerHour(), Duration.ofHours(1)),
                limit("forgot-password", properties.sendCodePerHour(), Duration.ofHours(1)));
    }

    private static Limit limit(String name, int requests, Duration period) {
        RequestMatcher matcher = PathPatternRequestMatcher.withDefaults()
                .matcher(HttpMethod.POST, "/api/auth/" + name);
        return new Limit(name, matcher, requests, period);
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        for (Limit limit : limits) {
            if (limit.matcher().matches(request)) {
                String key = limit.name() + ":" + request.getRemoteAddr();
                ConsumptionProbe probe = buckets.get(key, unused -> newBucket(limit)).tryConsumeAndReturnRemaining(1);
                if (!probe.isConsumed()) {
                    long seconds = Duration.ofNanos(probe.getNanosToWaitForRefill()).toSeconds() + 1;
                    response.setHeader(HttpHeaders.RETRY_AFTER, String.valueOf(seconds));
                    errorWriter.write(request, response, HttpStatus.TOO_MANY_REQUESTS,
                            "Too many attempts. Please try again later.");
                    return; // stop here, the controller never sees this request
                }
            }
        }
        chain.doFilter(request, response);
    }

    private static Bucket newBucket(Limit limit) {
        return Bucket.builder()
                .addLimit(rule -> rule.capacity(limit.requests()).refillGreedy(limit.requests(), limit.period()))
                .build();
    }
}
