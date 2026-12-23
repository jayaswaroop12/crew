# Step 1: build the program with the full Java kit. This part is thrown away afterwards.
FROM eclipse-temurin:25-jdk-alpine AS build
WORKDIR /app
COPY .mvn .mvn
COPY mvnw pom.xml ./
COPY src/main src/main
# The cache keeps the downloaded libraries for the next build. The tests run on GitHub, not here.
RUN --mount=type=cache,target=/root/.m2 ./mvnw -B -ntp -Dmaven.test.skip=true package

# Step 2: the small image that really runs. It has no source code and no build tools.
FROM eclipse-temurin:25-jre-alpine
RUN adduser -S crew
WORKDIR /app
COPY --from=build /app/target/*.jar crew.jar
# Not as administrator, so a break-in could do less harm
USER crew
EXPOSE 8081
HEALTHCHECK --interval=10s --timeout=5s --start-period=90s --start-interval=2s \
    CMD wget -q -O /dev/null http://127.0.0.1:8081/api/health || exit 1
CMD ["java", "-XX:MaxRAMPercentage=70", "-jar", "crew.jar"]
