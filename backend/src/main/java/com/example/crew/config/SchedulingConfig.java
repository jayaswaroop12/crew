package com.example.crew.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;

/** Turns on methods marked with @Scheduled. */
@Configuration
@EnableScheduling
public class SchedulingConfig {
}
