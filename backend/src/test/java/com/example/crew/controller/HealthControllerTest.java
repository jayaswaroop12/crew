package com.example.crew.controller;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.example.crew.config.JwtConfig;
import com.example.crew.config.SecurityConfig;
import com.example.crew.dto.HealthResponse;
import com.example.crew.security.ErrorResponseWriter;
import com.example.crew.security.RestAuthenticationEntryPoint;
import com.example.crew.service.AuditService;
import com.example.crew.service.HealthService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

/** Sends fake HTTP requests to the controller without starting a real server. */
@WebMvcTest(HealthController.class)
@Import({SecurityConfig.class, JwtConfig.class, RestAuthenticationEntryPoint.class,
        ErrorResponseWriter.class})
class HealthControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private HealthService healthService;

    @MockitoBean
    private AuditService audit;

    @Test
    void returns200WhenHealthy() throws Exception {
        when(healthService.check()).thenReturn(new HealthResponse("UP", "UP"));

        mockMvc.perform(get("/api/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"))
                .andExpect(jsonPath("$.database").value("UP"));
    }

    @Test
    void returns503WhenDatabaseIsDown() throws Exception {
        when(healthService.check()).thenReturn(new HealthResponse("DOWN", "DOWN"));

        mockMvc.perform(get("/api/health"))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.database").value("DOWN"));
    }
}
