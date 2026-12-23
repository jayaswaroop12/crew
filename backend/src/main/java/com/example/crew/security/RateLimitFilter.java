package com.example.crew.security;

import com.example.crew.config.RateLimitProperties;
import com.example.crew.entity.AuditEvent;
import com.example.crew.service.AuditService;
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
 * Slows down guessing and flooding. The login endpoints have strict limits per IP address.
 * On top of that, all requests of one user are limited together. Too many means 429.
 */
public class RateLimitFilter extends OncePerRequestFilter {

    private record Limit(String name, RequestMatcher matcher, RateLimiter limiter) {
    }

    private final List<Limit> loginLimits;
    private final RateLimiter allRequests;
    private final ErrorResponseWriter errorWriter;
    private final AuditService audit;

    public RateLimitFilter(RateLimitProperties properties, ErrorResponseWriter errorWriter, AuditService audit) {
        this.errorWriter = errorWriter;
        this.audit = audit;
        this.allRequests = new RateLimiter(properties.requestsPerMinute(), Duration.ofMinutes(1));
        this.loginLimits = List.of(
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
        return new Limit(name, matcher, new RateLimiter(requests, period));
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String address = request.getRemoteAddr();
        for (Limit limit : loginLimits) {
            if (limit.matcher().matches(request)
                    && isBlocked(limit.limiter(), address, limit.name(), request, response)) {
                return; // stop here, the controller never sees this request
            }
        }
        Long userId = LoggedInUser.idOrNull();
        // People in one college or office share an address, so logged-in users are counted one by one
        String key = userId == null ? address : "user " + userId;
        if (!isBlocked(allRequests, key, "all requests", request, response)) {
            chain.doFilter(request, response);
        }
    }

    private boolean isBlocked(RateLimiter limiter, String key, String name, HttpServletRequest request,
            HttpServletResponse response) throws IOException {
        Duration wait = limiter.tryOnce(key);
        if (wait.isZero()) {
            return false;
        }
        if (limiter.isNewToReport(key)) {
            audit.record(AuditEvent.TOO_MANY_REQUESTS, LoggedInUser.idOrNull(), "limit: " + name);
        }
        response.setHeader(HttpHeaders.RETRY_AFTER, String.valueOf(wait.toSeconds()));
        errorWriter.write(request, response, HttpStatus.TOO_MANY_REQUESTS,
                "Too many attempts. Please try again later.");
        return true;
    }
}
