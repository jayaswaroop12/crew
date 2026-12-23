package com.example.crew.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Refuses large requests before anyone reads them. Our biggest real request has a few kilobytes.
 * Without this, a stranger could send many megabytes and fill the server's memory.
 */
public class RequestSizeFilter extends OncePerRequestFilter {

    private static final long MAX_BYTES = 100 * 1024;

    private final ErrorResponseWriter errorWriter;

    public RequestSizeFilter(ErrorResponseWriter errorWriter) {
        this.errorWriter = errorWriter;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        if (request.getContentLengthLong() > MAX_BYTES) {
            errorWriter.write(request, response, HttpStatus.CONTENT_TOO_LARGE, "This request is too large");
        } else if (request.getHeader(HttpHeaders.TRANSFER_ENCODING) != null) {
            // Sent in pieces without a total size, so we could not check it. Browsers always send the size.
            errorWriter.write(request, response, HttpStatus.LENGTH_REQUIRED, "The request must state its size");
        } else {
            chain.doFilter(request, response);
        }
    }
}
