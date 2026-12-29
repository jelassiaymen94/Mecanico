CREATE TABLE provider (
    id BIGINT NOT NULL AUTO_INCREMENT,
    name VARCHAR(120) NOT NULL,
    phone VARCHAR(30) NOT NULL,
    vehicle VARCHAR(120) NOT NULL,
    rating DECIMAL(2, 1) NOT NULL,
    status VARCHAR(30) NOT NULL,
    current_lat DOUBLE NOT NULL,
    current_lng DOUBLE NOT NULL,
    created_at DATETIME(6) NOT NULL,
    updated_at DATETIME(6) NOT NULL,
    PRIMARY KEY (id),
    INDEX idx_provider_status (status)
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_unicode_ci;

CREATE TABLE service_request (
    id BIGINT NOT NULL AUTO_INCREMENT,
    customer_id VARCHAR(64) NOT NULL,
    service_type VARCHAR(30) NOT NULL,
    pickup_label VARCHAR(120) NOT NULL,
    pickup_address VARCHAR(255) NOT NULL,
    pickup_lat DOUBLE NOT NULL,
    pickup_lng DOUBLE NOT NULL,
    destination VARCHAR(255),
    vehicle VARCHAR(120),
    description TEXT NOT NULL,
    status VARCHAR(30) NOT NULL,
    created_at DATETIME(6) NOT NULL,
    updated_at DATETIME(6) NOT NULL,
    PRIMARY KEY (id),
    INDEX idx_service_request_customer (customer_id),
    INDEX idx_service_request_status (status),
    INDEX idx_service_request_type (service_type)
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_unicode_ci;

CREATE TABLE assignment (
    id BIGINT NOT NULL AUTO_INCREMENT,
    service_request_id BIGINT NOT NULL,
    provider_id BIGINT NOT NULL,
    start_lat DOUBLE NOT NULL,
    start_lng DOUBLE NOT NULL,
    target_lat DOUBLE NOT NULL,
    target_lng DOUBLE NOT NULL,
    current_lat DOUBLE NOT NULL,
    current_lng DOUBLE NOT NULL,
    distance_km DECIMAL(8, 2) NOT NULL,
    eta_minutes INT NOT NULL,
    progress_percent INT NOT NULL,
    assigned_at DATETIME(6) NOT NULL,
    started_at DATETIME(6),
    updated_at DATETIME(6) NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_assignment_service_request (service_request_id),
    INDEX idx_assignment_provider (provider_id),
    CONSTRAINT fk_assignment_service_request
        FOREIGN KEY (service_request_id) REFERENCES service_request (id)
        ON DELETE CASCADE,
    CONSTRAINT fk_assignment_provider
        FOREIGN KEY (provider_id) REFERENCES provider (id)
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_unicode_ci;

CREATE TABLE tracking_event (
    id BIGINT NOT NULL AUTO_INCREMENT,
    assignment_id BIGINT NOT NULL,
    latitude DOUBLE NOT NULL,
    longitude DOUBLE NOT NULL,
    progress_percent INT NOT NULL,
    eta_minutes INT NOT NULL,
    recorded_at DATETIME(6) NOT NULL,
    PRIMARY KEY (id),
    INDEX idx_tracking_event_assignment (assignment_id),
    CONSTRAINT fk_tracking_event_assignment
        FOREIGN KEY (assignment_id) REFERENCES assignment (id)
        ON DELETE CASCADE
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_unicode_ci;
