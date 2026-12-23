package com.example.crew.service;

import com.example.crew.entity.AuditEntry;
import com.example.crew.entity.AuditEvent;
import com.example.crew.repository.AuditEntryRepository;
import java.time.Duration;
import java.time.Instant;
import java.util.concurrent.TimeUnit;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

/**
 * Writes security events to the audit log. If something bad happens, we can see who did what and when.
 * Callers must never pass a password, code, token or typed email address.
 */
@Service
public class AuditService {

    static final Duration KEPT_FOR = Duration.ofDays(90);
    private static final int MAX_DETAILS = 200;

    private final AuditEntryRepository entries;

    public AuditService(AuditEntryRepository entries) {
        this.entries = entries;
    }

    /** Adds one entry. The user id may be null if we do not know who it is. */
    @Transactional
    public void record(AuditEvent event, Long userId, String details) {
        String shortDetails = details != null && details.length() > MAX_DETAILS
                ? details.substring(0, MAX_DETAILS) : details;
        entries.save(new AuditEntry(event, userId, currentAddress(), shortDetails));
    }

    /** Deletes entries after 90 days, because an IP address is personal data. Runs once a day. */
    @Scheduled(initialDelay = 3, fixedDelay = 24 * 60, timeUnit = TimeUnit.MINUTES)
    @Transactional
    public void deleteOld() {
        entries.deleteCreatedBefore(Instant.now().minus(KEPT_FOR));
    }

    /** Spring remembers the request that is being answered, so callers need not pass the address around. */
    private static String currentAddress() {
        return RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes current
                ? current.getRequest().getRemoteAddr() : "unknown";
    }
}
