ALTER TABLE service_request
    ADD COLUMN contact_email VARCHAR(180) NULL AFTER customer_id;

ALTER TABLE assignment
    ADD COLUMN routing_source VARCHAR(30) NULL AFTER current_lng,
    ADD COLUMN route_geometry TEXT NULL AFTER routing_source,
    ADD COLUMN initial_eta_minutes INT NULL AFTER eta_minutes;
