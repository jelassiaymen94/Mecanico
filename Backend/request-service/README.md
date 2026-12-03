# Request Service (MS2)

Java 17 / Spring Boot REST API for creating and managing automotive service requests. It uses a file-based H2 database and registers as `request-service` with the Eureka server at `http://localhost:8761/eureka`.

## Run

Start each service in a separate terminal, from the repository root, in this order:

```shell
mvn -f backend/discovery-server/pom.xml spring-boot:run
mvn -f backend/request-service/pom.xml spring-boot:run
mvn -f backend/api-gateway/pom.xml spring-boot:run
```

The discovery server runs at `http://localhost:8761` and its dashboard is available at `http://localhost:8761`.
The API Gateway listens on `http://localhost:8080` and forwards `/api/requests` requests to the registered request service.

To run this service directly instead:

```shell
cd backend/request-service
mvn spring-boot:run
```

The service itself listens on `http://localhost:8082`. Requests are persisted in the local H2 database; no sample data is seeded.

- Swagger UI: `http://localhost:8082/swagger-ui.html`
- OpenAPI JSON: `http://localhost:8082/v3/api-docs`
- H2 console: `http://localhost:8082/h2-console` (JDBC URL `jdbc:h2:file:./data/requestdb`, user `sa`, empty password)

The Angular origin `http://localhost:4200` is allowed by the global CORS configuration. Start the Eureka server separately on port `8761` for service registration.

## Main endpoints

All request operations are under `/api/requests`. The collection endpoint accepts `status`, `category`, `customerId`, `vehicleId`, `page`, and `size` query parameters. Requests retain status history; `DELETE /{id}` cancels a request when its state allows it.
