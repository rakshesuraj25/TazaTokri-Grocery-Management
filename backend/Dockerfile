# Stage 1: Build Spring Boot Backend JAR
FROM eclipse-temurin:21-jdk-alpine AS build
WORKDIR /workspace

COPY .mvn/ .mvn/
COPY mvnw pom.xml ./
# Render builds for many people from one address, so Maven Central sometimes answers "429 Too Many Requests".
# Then everything is fetched from Google's official copy instead.
RUN chmod +x mvnw && (./mvnw dependency:go-offline -B \
    || MVNW_REPOURL=https://maven-central.storage-download.googleapis.com/maven2 \
       ./mvnw dependency:go-offline -B -s .mvn/mirror-settings.xml)

COPY src/ src/
RUN ./mvnw package -DskipTests -B \
    || MVNW_REPOURL=https://maven-central.storage-download.googleapis.com/maven2 \
       ./mvnw package -DskipTests -B -s .mvn/mirror-settings.xml

# Stage 2: Hardened Non-Root JRE Runtime
FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
ENV TZ=Asia/Kolkata

RUN addgroup -S -g 1001 tazatokri && adduser -S -u 1001 -G tazatokri tazatokri \
    && mkdir -p /app/data/private-uploads /app/data/backups \
    && chown -R tazatokri:tazatokri /app

COPY --from=build --chown=tazatokri:tazatokri /workspace/target/*.jar /app/app.jar

USER tazatokri
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=25s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:8080/actuator/health/liveness || exit 1

ENTRYPOINT ["java", "-XX:+UseContainerSupport", "-XX:MaxRAMPercentage=35.0", "-XX:+UseG1GC", "-XX:+ExitOnOutOfMemoryError", "-Djava.security.egd=file:/dev/./urandom", "-jar", "/app/app.jar"]
