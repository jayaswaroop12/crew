package com.example.crew;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.MockMvc;

/** Checks the Swagger page when it is turned on. AuthIntegrationTest checks that it is hidden otherwise. */
@SpringBootTest(properties = "SWAGGER_ENABLED=true")
@AutoConfigureMockMvc
@Import(TestDatabaseConfig.class)
class SwaggerTest {

    @Autowired private MockMvc mockMvc;

    @Test
    void opensWithoutLoginButKeepsTheApiProtected() throws Exception {
        mockMvc.perform(get("/swagger-ui")).andExpect(status().is3xxRedirection());
        mockMvc.perform(get("/swagger-ui/index.html"))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Security-Policy", containsString("default-src 'self'")));
        mockMvc.perform(get("/api/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(header().string("Content-Security-Policy", containsString("default-src 'none'")));
    }

    @Test
    void documentsEveryEndpoint() throws Exception {
        String docs = mockMvc.perform(get("/v3/api-docs")).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();

        Map<String, Map<String, Object>> paths = JsonPath.read(docs, "$.paths");
        assertThat(paths.values().stream().mapToInt(Map::size).sum()).isEqualTo(26);
        paths.forEach((path, operations) -> operations.forEach((method, operation) ->
                assertThat(((Map<?, ?>) operation).containsKey("summary")).as(method + " " + path).isTrue()));
        assertThat(docs).contains("ErrorResponse").doesNotContain("passwordHash", "\"name\":\"userId\"");
        List<Object> loginSecurity = JsonPath.read(docs, "$.paths['/api/auth/login'].post.security");
        assertThat(loginSecurity).isEmpty();
    }
}
