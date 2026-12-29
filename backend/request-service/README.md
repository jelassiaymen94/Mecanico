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

## Docker

From the repository root, build the Request Service image:

```powershell
docker build -t mecanico-request-service ./Backend/request-service
```

Run it directly for a standalone API check (Eureka is disabled in this mode):

```powershell
docker run -d --name mecanico-request-service -p 8091:8089 -v request-service-data:/app/data -e EUREKA_CLIENT_ENABLED=false mecanico-request-service
```

Check `docker ps`, `docker logs mecanico-request-service`, then open `http://localhost:8091/swagger-ui.html` or call `http://localhost:8091/api/requests`. The host uses port `8091` so a locally running Request Service can keep port `8089`. The named volume keeps the H2 files under `/app/data` when the container is removed. To register with Eureka running on the host, pass `-e EUREKA_URL=http://host.docker.internal:8761/eureka` instead of disabling the Eureka client.

## Main endpoints

All request operations are under `/api/requests`. The collection endpoint accepts `status`, `category`, `customerId`, `vehicleId`, `page`, and `size` query parameters. Requests retain status history; `DELETE /{id}` cancels a request when its state allows it.

## Fleet maintenance windows

Maintenance windows are managed inside Request Service. A fleet manager can select compatible `CREATED` requests for one customer and service area, then create a future window with a time range and vehicle capacity. The service links and schedules those requests at the window start. A customer creating another request can ask for compatible planned windows and accept one; suggestions require the same customer and service area, a future planned window, available vehicle capacity, and a compatible requested time.

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/requests/maintenance-windows` | List windows, optionally filtered by `customerId` or `status` |
| `POST` | `/api/requests/maintenance-windows` | Create a window and group request IDs |
| `GET` | `/api/requests/maintenance-windows/{id}` | Read a window and its request IDs |
| `PUT` | `/api/requests/maintenance-windows/{id}/providers` | Assign one or two providers across every grouped request and confirm the window |
| `PUT` | `/api/requests/maintenance-windows/{id}/status` | Move a window through its lifecycle |
| `DELETE` | `/api/requests/maintenance-windows/{id}` | Delete a window while preserving its requests and their provider assignments |
| `GET` | `/api/requests/maintenance-windows/requests/{requestId}/suggestions` | Find windows a new request can join |
| `POST` | `/api/requests/maintenance-windows/{windowId}/requests/{requestId}` | Accept a window suggestion |

Window lifecycle: `PLANNED → CONFIRMED → IN_PROGRESS → COMPLETED`; planned or confirmed windows can be cancelled. Confirmation requires every grouped request to have a provider. The admin can choose one or two providers and assign each request to one of them; each request then moves to `ASSIGNED`. Starting the window moves its assigned requests to `IN_PROGRESS`, and completing it moves those requests to `COMPLETED`. A window can be deleted in any status; deletion removes the group while preserving the individual requests, their statuses, and provider assignments.
