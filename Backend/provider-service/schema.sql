-- ============================================================
-- Base de données: mecanico_provider_db
-- Microservice: MS4 - Provider Service (Catalogue Prestataires)
-- ============================================================

CREATE DATABASE IF NOT EXISTS `mecanico_provider_db` 
CHARACTER SET utf8mb4 
COLLATE utf8mb4_unicode_ci;

USE `mecanico_provider_db`;

-- Table: providers
CREATE TABLE IF NOT EXISTS `providers` (
    `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
    `user_id` VARCHAR(100),
    `name` VARCHAR(255) NOT NULL,
    `type` VARCHAR(30) NOT NULL,
    `description` TEXT,
    `phone` VARCHAR(50),
    `email` VARCHAR(120),
    `address` VARCHAR(255),
    `latitude` DOUBLE,
    `longitude` DOUBLE,
    `city` VARCHAR(100),
    `status` VARCHAR(30) NOT NULL DEFAULT 'ACTIVE',
    `available` BOOLEAN NOT NULL DEFAULT TRUE,
    `price` DECIMAL(10, 2),
    `rating_avg` DOUBLE DEFAULT 0.0,
    `rating_count` INT DEFAULT 0,
    `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
    `updated_at` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Table: service_offerings
CREATE TABLE IF NOT EXISTS `service_offerings` (
    `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
    `provider_id` BIGINT NOT NULL,
    `service_type` VARCHAR(50) NOT NULL,
    `base_price` DECIMAL(10, 2),
    `price_per_km` DECIMAL(10, 2),
    `estimated_duration` INT,
    `active` BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT `fk_service_provider` FOREIGN KEY (`provider_id`) REFERENCES `providers` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Table: availability_slots
CREATE TABLE IF NOT EXISTS `availability_slots` (
    `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
    `provider_id` BIGINT NOT NULL,
    `day_of_week` INT NOT NULL,
    `open_time` TIME,
    `close_time` TIME,
    `available_24h` BOOLEAN NOT NULL DEFAULT FALSE,
    CONSTRAINT `fk_slot_provider` FOREIGN KEY (`provider_id`) REFERENCES `providers` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
