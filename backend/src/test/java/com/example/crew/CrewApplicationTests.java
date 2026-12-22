package com.example.crew;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;

@SpringBootTest
@Import(TestDatabaseConfig.class)
class CrewApplicationTests {

    // Passes only if the whole app starts and every entity matches its table
    @Test
    void contextLoads() {
    }
}
