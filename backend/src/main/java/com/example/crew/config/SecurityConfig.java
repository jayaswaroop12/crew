package com.example.crew.config;

import com.example.crew.security.ErrorResponseWriter;
import com.example.crew.security.RateLimitFilter;
import com.example.crew.security.RequestSizeFilter;
import com.example.crew.security.RestAuthenticationEntryPoint;
import com.example.crew.service.AuditService;
import jakarta.servlet.DispatcherType;
import java.time.Duration;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.server.resource.web.BearerTokenResolver;
import org.springframework.security.oauth2.server.resource.web.DefaultBearerTokenResolver;
import org.springframework.security.oauth2.server.resource.web.authentication.BearerTokenAuthenticationFilter;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter.ReferrerPolicy;
import org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher;
import org.springframework.security.web.util.matcher.RequestMatcher;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;
import org.springframework.web.filter.CorsFilter;

/** Decides which addresses are open, which need a login, and which websites may call us. */
@Configuration
@EnableWebSecurity
@EnableConfigurationProperties(RateLimitProperties.class)
public class SecurityConfig {

    @Bean
    SecurityFilterChain securityFilterChain(HttpSecurity http, RestAuthenticationEntryPoint entryPoint,
            ErrorResponseWriter errorWriter, RateLimitProperties rateLimits, AuditService audit,
            @Value("${app.frontend-origin}") String frontendOrigin) throws Exception {
        return http
                // The access token travels in a header, and the refresh cookie is SameSite=Strict,
                // so another website cannot misuse a login (CSRF).
                .csrf(csrf -> csrf.disable())
                .cors(cors -> cors.configurationSource(corsRules(frontendOrigin)))
                // After CORS, so the browser lets our React app read the error message
                .addFilterAfter(new RequestSizeFilter(errorWriter), CorsFilter.class)
                // After the token check, so that the limit can count per user
                .addFilterAfter(new RateLimitFilter(rateLimits, errorWriter, audit),
                        BearerTokenAuthenticationFilter.class)
                // The server keeps no login session. Every request must bring its token.
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .headers(headers -> headers
                        // We send only JSON, so a browser never needs to load anything from a reply
                        .contentSecurityPolicy(csp ->
                                csp.policyDirectives("default-src 'none'; frame-ancestors 'none'"))
                        .referrerPolicy(referrer -> referrer.policy(ReferrerPolicy.NO_REFERRER)))
                .authorizeHttpRequests(requests -> requests
                        .dispatcherTypeMatchers(DispatcherType.ERROR).permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/health").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/auth/register", "/api/auth/login",
                                "/api/auth/refresh", "/api/auth/logout", "/api/auth/verify-email",
                                "/api/auth/resend-code", "/api/auth/forgot-password",
                                "/api/auth/reset-password").permitAll()
                        // Safe default: anything not listed above needs a login
                        .anyRequest().authenticated())
                .oauth2ResourceServer(server -> server
                        .jwt(Customizer.withDefaults())
                        .bearerTokenResolver(tokenResolver())
                        .authenticationEntryPoint(entryPoint))
                .exceptionHandling(errors -> errors.authenticationEntryPoint(entryPoint))
                .build();
    }

    /**
     * Opens the Swagger pages, only when they are turned on. They need their own scripts and styles,
     * so their browser rules are a little looser. All other addresses keep the strict rules above.
     */
    @Bean
    @Order(1) // checked before the main rules
    @ConditionalOnProperty("springdoc.swagger-ui.enabled")
    SecurityFilterChain swaggerFilterChain(HttpSecurity http) throws Exception {
        return http
                .securityMatcher("/swagger-ui", "/swagger-ui/**", "/v3/api-docs", "/v3/api-docs/**")
                .authorizeHttpRequests(requests -> requests.anyRequest().permitAll())
                .csrf(csrf -> csrf.disable())
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .headers(headers -> headers.contentSecurityPolicy(csp -> csp.policyDirectives(
                        "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; "
                                + "frame-ancestors 'none'")))
                .build();
    }

    /** BCrypt is slow on purpose, which makes guessing passwords expensive. */
    @Bean
    PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    /** CORS: browsers block other websites from calling us, except the one listed here. */
    private static UrlBasedCorsConfigurationSource corsRules(String frontendOrigin) {
        CorsConfiguration rules = new CorsConfiguration();
        rules.setAllowedOrigins(List.of(frontendOrigin));
        rules.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE"));
        rules.setAllowedHeaders(List.of(HttpHeaders.AUTHORIZATION, HttpHeaders.CONTENT_TYPE));
        rules.setExposedHeaders(List.of(HttpHeaders.RETRY_AFTER));
        rules.setAllowCredentials(true); // allows the refresh cookie
        rules.setMaxAge(Duration.ofHours(1));
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", rules);
        return source;
    }

    /** Auth endpoints ignore access tokens, so an expired one cannot block a refresh or logout. */
    private static BearerTokenResolver tokenResolver() {
        RequestMatcher authEndpoints = PathPatternRequestMatcher.withDefaults().matcher("/api/auth/**");
        DefaultBearerTokenResolver normal = new DefaultBearerTokenResolver();
        return request -> authEndpoints.matches(request) ? null : normal.resolve(request);
    }
}
