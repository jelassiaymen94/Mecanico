FROM eclipse-temurin:17-jre-jammy
WORKDIR /app
COPY target/provider-service-*.jar app.jar
USER 10001
EXPOSE 8088
ENTRYPOINT ["java","-jar","app.jar"]
