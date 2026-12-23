package com.example.crew.config;

import com.example.crew.dto.ErrorResponse;
import io.swagger.v3.core.converter.AnnotatedType;
import io.swagger.v3.core.converter.ModelConverters;
import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.media.Content;
import io.swagger.v3.oas.models.media.MediaType;
import io.swagger.v3.oas.models.media.Schema;
import io.swagger.v3.oas.models.responses.ApiResponse;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Texts and login button of the Swagger page. */
@Configuration
public class OpenApiConfig {

    private static final String LOGIN = "accessToken";

    @Bean
    OpenAPI crewApi() {
        return new OpenAPI()
                .info(new Info().title("Crew API").version("1.0")
                        .description("Communities, events and RSVPs. Log in first, then click Authorize "
                                + "and paste your access token. The text in brackets shows who may use an endpoint."))
                .components(new Components().addSecuritySchemes(LOGIN,
                        new SecurityScheme().type(SecurityScheme.Type.HTTP).scheme("bearer").bearerFormat("JWT")))
                .addSecurityItem(new SecurityRequirement().addList(LOGIN));
    }

    /** Tells Swagger that every endpoint can answer with our error format. */
    @Bean
    OpenApiCustomizer errorFormat() {
        return api -> {
            var error = ModelConverters.getInstance(true)
                    .resolveAsResolvedSchema(new AnnotatedType(ErrorResponse.class));
            api.getComponents().addSchemas("ErrorResponse", error.schema);
            Content content = new Content().addMediaType("application/json",
                    new MediaType().schema(new Schema<>().$ref("#/components/schemas/ErrorResponse")));
            api.getPaths().values().stream().flatMap(path -> path.readOperations().stream())
                    .forEach(operation -> operation.getResponses().addApiResponse("default", new ApiResponse()
                            .description("Error: 400 input, 401 login, 403 not allowed, 404 not found, "
                                    + "409 conflict, 413 too large, 429 too many requests").content(content)));
        };
    }
}
