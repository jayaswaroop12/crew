package com.example.crew.exception;

import com.example.crew.dto.ErrorResponse;
import com.example.crew.entity.AuditEvent;
import com.example.crew.security.LoggedInUser;
import com.example.crew.service.AuditService;
import jakarta.servlet.http.HttpServletRequest;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import org.apache.tomcat.util.http.InvalidParameterException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.ServletWebRequest;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

/**
 * Turns every exception into the same JSON error format.
 * The parent class already knows Spring's own errors, such as 404 and 405.
 */
@RestControllerAdvice
public class GlobalExceptionHandler extends ResponseEntityExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    private final AuditService audit;

    public GlobalExceptionHandler(AuditService audit) {
        this.audit = audit;
    }

    @ExceptionHandler(EmailAlreadyUsedException.class)
    ResponseEntity<Object> handleEmailAlreadyUsed(EmailAlreadyUsedException ex, WebRequest request) {
        return build(HttpStatus.CONFLICT, ex.getMessage(), Map.of("email", ex.getMessage()), request);
    }

    @ExceptionHandler(InvalidCredentialsException.class)
    ResponseEntity<Object> handleInvalidCredentials(InvalidCredentialsException ex, WebRequest request) {
        return build(HttpStatus.UNAUTHORIZED, ex.getMessage(), Map.of(), request);
    }

    @ExceptionHandler(ForbiddenException.class)
    ResponseEntity<Object> handleForbidden(ForbiddenException ex, WebRequest request) {
        Long userId = LoggedInUser.idOrNull();
        if (userId != null) { // a refused login is already in the audit log
            HttpServletRequest refused = ((ServletWebRequest) request).getRequest();
            audit.record(AuditEvent.ACCESS_DENIED, userId, refused.getMethod() + " " + refused.getRequestURI());
        }
        return build(HttpStatus.FORBIDDEN, ex.getMessage(), Map.of(), request);
    }

    @ExceptionHandler(TooManyAttemptsException.class)
    ResponseEntity<Object> handleTooManyAttempts(TooManyAttemptsException ex, WebRequest request) {
        ResponseEntity<Object> response = build(HttpStatus.TOO_MANY_REQUESTS, ex.getMessage(), Map.of(), request);
        return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                .header(HttpHeaders.RETRY_AFTER, String.valueOf(ex.getWait().toSeconds())).body(response.getBody());
    }

    @ExceptionHandler(NotFoundException.class)
    ResponseEntity<Object> handleNotFound(NotFoundException ex, WebRequest request) {
        return build(HttpStatus.NOT_FOUND, ex.getMessage(), Map.of(), request);
    }

    @ExceptionHandler(ConflictException.class)
    ResponseEntity<Object> handleConflict(ConflictException ex, WebRequest request) {
        return build(HttpStatus.CONFLICT, ex.getMessage(), Map.of(), request);
    }

    @ExceptionHandler(InvalidFieldException.class)
    ResponseEntity<Object> handleInvalidField(InvalidFieldException ex, WebRequest request) {
        return build(HttpStatus.BAD_REQUEST, "Please check your input", Map.of(ex.getField(), ex.getMessage()),
                request);
    }

    /** The part of the address after "?" is broken. That is the caller's mistake, not ours. */
    @ExceptionHandler(InvalidParameterException.class)
    ResponseEntity<Object> handleBrokenAddress(InvalidParameterException ex, WebRequest request) {
        return build(HttpStatus.BAD_REQUEST, "The address has an invalid value", Map.of(), request);
    }

    /** Anything unexpected: full details in the log, nothing technical for the user. */
    @ExceptionHandler(Exception.class)
    ResponseEntity<Object> handleUnexpected(Exception ex, WebRequest request) {
        log.error("Unexpected error", ex);
        return build(HttpStatus.INTERNAL_SERVER_ERROR, "Something went wrong. Please try again.", Map.of(), request);
    }

    /** Called when a rule such as @NotBlank fails on a @Valid request. */
    @Override
    protected ResponseEntity<Object> handleMethodArgumentNotValid(MethodArgumentNotValidException ex,
            HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        Map<String, String> fieldErrors = new LinkedHashMap<>();
        // Keep only the first problem of each field
        ex.getBindingResult().getFieldErrors()
                .forEach(error -> fieldErrors.putIfAbsent(error.getField(), error.getDefaultMessage()));
        return build(status, "Please check your input", fieldErrors, request);
    }

    /** Called when the request body is missing, is not correct JSON, or has a value we do not know. */
    @Override
    protected ResponseEntity<Object> handleHttpMessageNotReadable(HttpMessageNotReadableException ex,
            HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        return build(status, "The request body is missing or has an invalid value", Map.of(), request);
    }

    /** All other Spring errors end up here. */
    @Override
    protected ResponseEntity<Object> handleExceptionInternal(Exception ex, Object body, HttpHeaders headers,
            HttpStatusCode status, WebRequest request) {
        ResponseEntity<Object> response = build(status, reason(status), Map.of(), request);
        return ResponseEntity.status(status).headers(headers).body(response.getBody());
    }

    private ResponseEntity<Object> build(HttpStatusCode status, String message, Map<String, String> fieldErrors,
            WebRequest request) {
        String path = ((ServletWebRequest) request).getRequest().getRequestURI();
        return ResponseEntity.status(status).body(
                new ErrorResponse(Instant.now(), status.value(), reason(status), message, path, fieldErrors));
    }

    private static String reason(HttpStatusCode status) {
        HttpStatus known = HttpStatus.resolve(status.value());
        return known == null ? "Error" : known.getReasonPhrase();
    }
}
