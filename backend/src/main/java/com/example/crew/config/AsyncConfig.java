package com.example.crew.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableAsync;

/** Turns on methods marked with @Async. They run in the background. */
@Configuration
@EnableAsync
public class AsyncConfig {
}
