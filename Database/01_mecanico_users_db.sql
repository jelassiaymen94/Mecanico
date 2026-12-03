-- ============================================================
--  MECANICO - Users microservice database
--  Database : mecanico_users_db
--  MySQL 8+ / MariaDB 10.4+
--  WAMP: import this file in phpMyAdmin or run:
--    mysql -u root < 01_mecanico_users_db.sql
-- ============================================================

CREATE DATABASE IF NOT EXISTS mecanico_users_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE mecanico_users_db;

-- ------------------------------------------------------------
-- 1. app_user
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS app_user (
  id              BIGINT       NOT NULL AUTO_INCREMENT,
  email           VARCHAR(180) NOT NULL,
  password_hash   VARCHAR(255) NOT NULL,
  first_name      VARCHAR(80)  NOT NULL,
  last_name       VARCHAR(80)  NOT NULL,
  phone           VARCHAR(30)  NULL,
  role            ENUM('DRIVER','PROVIDER','FLEET_MANAGER','ADMIN') NOT NULL DEFAULT 'DRIVER',
  status          ENUM('PENDING','ACTIVE','SUSPENDED','DISABLED')   NOT NULL DEFAULT 'ACTIVE',
  avatar_url      VARCHAR(500) NULL,
  company_name    VARCHAR(150) NULL,
  bio             VARCHAR(1000) NULL,
  date_of_birth   DATE         NULL,
  email_verified  BOOLEAN      NOT NULL DEFAULT FALSE,
  last_login_at   DATETIME     NULL,
  created_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_user_email (email),
  UNIQUE KEY uk_user_phone (phone),
  KEY idx_user_role (role),
  KEY idx_user_status (status),
  KEY idx_user_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------
-- 2. user_address
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS user_address (
  id            BIGINT       NOT NULL AUTO_INCREMENT,
  user_id       BIGINT       NOT NULL,
  label         ENUM('HOME','WORK','OTHER') NOT NULL DEFAULT 'HOME',
  full_name     VARCHAR(160) NULL,
  phone         VARCHAR(30)  NULL,
  street        VARCHAR(255) NOT NULL,
  city          VARCHAR(100) NOT NULL,
  governorate   VARCHAR(100) NULL,
  postal_code   VARCHAR(20)  NULL,
  country       VARCHAR(80)  NOT NULL DEFAULT 'Tunisia',
  latitude      DECIMAL(10,7) NULL,
  longitude     DECIMAL(10,7) NULL,
  is_default    BOOLEAN      NOT NULL DEFAULT FALSE,
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_address_user (user_id),
  KEY idx_address_default (user_id, is_default),
  CONSTRAINT fk_address_user FOREIGN KEY (user_id)
    REFERENCES app_user (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------
-- 3. refresh_token (JWT refresh tokens, rotated on each use)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS refresh_token (
  id          BIGINT       NOT NULL AUTO_INCREMENT,
  user_id     BIGINT       NOT NULL,
  token       VARCHAR(128) NOT NULL,
  expires_at  DATETIME     NOT NULL,
  revoked     BOOLEAN      NOT NULL DEFAULT FALSE,
  user_agent  VARCHAR(255) NULL,
  ip_address  VARCHAR(64)  NULL,
  created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_refresh_token (token),
  KEY idx_refresh_user (user_id),
  KEY idx_refresh_expiry (expires_at),
  CONSTRAINT fk_refresh_user FOREIGN KEY (user_id)
    REFERENCES app_user (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
--  DEMO DATA
--  All demo accounts use the password: Password123!
--  BCrypt hash below is a valid hash for that password.
-- ============================================================

INSERT INTO app_user
  (id, email, password_hash, first_name, last_name, phone, role, status,
   company_name, bio, date_of_birth, email_verified, created_at, updated_at)
VALUES
  (1, 'admin@mecanico.tn',    '$2a$10$YWdBIJqYevgLa4lWo2AwDOz6dL/OsyZV9gFe2loE3IRU3juVjKw3S',
      'Amine', 'Ben Salah', '+216 20 111 111', 'ADMIN', 'ACTIVE',
      'Mecanico', 'Platform administrator and fleet supervisor.', '1990-01-15', TRUE, NOW(), NOW()),
  (2, 'driver@mecanico.tn',   '$2a$10$YWdBIJqYevgLa4lWo2AwDOz6dL/OsyZV9gFe2loE3IRU3juVjKw3S',
      'Yassine', 'Trabelsi', '+216 21 222 222', 'DRIVER', 'ACTIVE',
      NULL, 'Driver, car enthusiast and Mecanico beta tester.', '1994-05-12', TRUE, NOW(), NOW()),
  (3, 'driver2@mecanico.tn',  '$2a$10$YWdBIJqYevgLa4lWo2AwDOz6dL/OsyZV9gFe2loE3IRU3juVjKw3S',
      'Salma', 'Khaled', '+216 22 333 333', 'DRIVER', 'ACTIVE',
      NULL, 'Driver of a 2017 Renault Clio.', '1996-09-03', TRUE, NOW(), NOW()),
  (4, 'fleet@mecanico.tn',    '$2a$10$YWdBIJqYevgLa4lWo2AwDOz6dL/OsyZV9gFe2loE3IRU3juVjKw3S',
      'Nizar', 'Gharbi', '+216 23 444 444', 'FLEET_MANAGER', 'ACTIVE',
      'Tunis Fleet Services', 'Manages a small corporate fleet in Tunis.', '1988-03-21', TRUE, NOW(), NOW()),
  (5, 'provider@mecanico.tn', '$2a$10$YWdBIJqYevgLa4lWo2AwDOz6dL/OsyZV9gFe2loE3IRU3juVjKw3S',
      'Karim', 'Mansour', '+216 24 555 555', 'PROVIDER', 'ACTIVE',
      'Garage Central Tunis', 'Independent garage: servicing, repairs and inspections.', '1985-07-08', TRUE, NOW(), NOW()),
  (6, 'pending@mecanico.tn',  '$2a$10$YWdBIJqYevgLa4lWo2AwDOz6dL/OsyZV9gFe2loE3IRU3juVjKw3S',
      'Ines', 'Ayari', '+216 25 666 666', 'DRIVER', 'PENDING',
      NULL, 'Registration awaiting administrator approval.', '1998-12-19', FALSE, NOW(), NOW())
ON DUPLICATE KEY UPDATE email = VALUES(email);

ALTER TABLE app_user AUTO_INCREMENT = 100;

INSERT INTO user_address
  (id, user_id, label, full_name, phone, street, city, governorate, postal_code, country, is_default)
VALUES
  (1, 2, 'HOME', 'Yassine Trabelsi', '+216 21 222 222', '12 Rue du Lac Turkana', 'Tunis', 'Tunis', '1053', 'Tunisia', TRUE),
  (2, 2, 'WORK', 'Yassine Trabelsi', '+216 21 222 222', 'Avenue Habib Bourguiba, Immeuble Le Palace', 'Tunis', 'Tunis', '1001', 'Tunisia', FALSE),
  (3, 4, 'WORK', 'Tunis Fleet Services', '+216 23 444 444', 'Zone Industrielle Charguia II', 'Ariana', 'Ariana', '2035', 'Tunisia', TRUE),
  (4, 5, 'WORK', 'Garage Central Tunis', '+216 24 555 555', '45 Rue de Marseille', 'Tunis', 'Tunis', '1001', 'Tunisia', TRUE)
ON DUPLICATE KEY UPDATE id = VALUES(id);

ALTER TABLE user_address AUTO_INCREMENT = 100;

-- ============================================================
--  Database account used by Spring Boot (optional)
-- ============================================================
-- CREATE USER IF NOT EXISTS 'mecanico'@'localhost' IDENTIFIED BY 'mecanico';
-- GRANT ALL PRIVILEGES ON mecanico_users_db.* TO 'mecanico'@'localhost';
-- FLUSH PRIVILEGES;
