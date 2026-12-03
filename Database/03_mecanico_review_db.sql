-- ============================================================
--  MECANICO - MS5 Review & Rating database
--  Database : mecanico_review_db
--  MySQL 8+ / MariaDB 10.4+
--
--  The MS5 service runs on MongoDB (Spring Data documents). This
--  script is the relational mirror of the three collections, kept
--  for the AWD deliverable, SQL tooling and jury review.
--  It contains the same demo dataset as DemoDataSeeder.java:
--    - 18 completed requests (12 already reviewed, 6 available)
--    - 12 reviews across every status
--    - 3 provider replies
--
--  WAMP: import this file in phpMyAdmin or run:
--    mysql -u root < 03_mecanico_review_db.sql
-- ============================================================

CREATE DATABASE IF NOT EXISTS mecanico_review_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE mecanico_review_db;

-- ------------------------------------------------------------
-- 1. Reviews
--    One row per review. request_id is unique: a completed
--    request can only be reviewed once.
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS review (
  id                 CHAR(24)     NOT NULL,
  request_id         BIGINT       NOT NULL,
  customer_id        BIGINT       NOT NULL,
  provider_id        BIGINT       NOT NULL,
  stars              TINYINT      NOT NULL,
  comment            VARCHAR(1000) NULL,
  source             ENUM('CLIENT','PROVIDER') NOT NULL DEFAULT 'CLIENT',
  status             ENUM('PENDING','PUBLISHED','FLAGGED','REMOVED','REJECTED')
                     NOT NULL DEFAULT 'PUBLISHED',
  flag_reason        VARCHAR(255) NULL,
  flagged_by         BIGINT       NULL,
  flagged_at         DATETIME(3)  NULL,
  moderation_comment VARCHAR(500) NULL,
  moderated_by       BIGINT       NULL,
  moderated_at       DATETIME(3)  NULL,
  created_at         DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at         DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
                     ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uk_review_request (request_id),
  KEY idx_review_customer (customer_id),
  KEY idx_review_provider_status_created (provider_id, status, created_at DESC),
  CONSTRAINT chk_review_stars CHECK (stars BETWEEN 1 AND 5)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------
-- 2. Provider replies
--    One public reply per review (review_id unique).
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS review_reply (
  id          CHAR(24)      NOT NULL,
  review_id   CHAR(24)      NOT NULL,
  provider_id BIGINT        NOT NULL,
  message     VARCHAR(1000) NOT NULL,
  replied_at  DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at  DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
              ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uk_reply_review (review_id),
  KEY idx_reply_provider (provider_id),
  CONSTRAINT fk_reply_review FOREIGN KEY (review_id)
    REFERENCES review (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------
-- 3. Completed requests
--    Ledger fed by the MS2 "request.completed" event. It
--    materialises the right to review. review_id is filled when
--    the request has been reviewed.
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS completed_request (
  id           CHAR(24)    NOT NULL,
  request_id   BIGINT      NOT NULL,
  customer_id  BIGINT      NOT NULL,
  provider_id  BIGINT      NOT NULL,
  completed_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  review_id    CHAR(24)    NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uk_completed_request (request_id),
  KEY idx_completed_customer (customer_id),
  CONSTRAINT fk_completed_review FOREIGN KEY (review_id)
    REFERENCES review (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------
-- 4. Provider rating (computed, never stored)
--    Average only counts PUBLISHED reviews, exactly like
--    RatingService in the service.
-- ------------------------------------------------------------
CREATE OR REPLACE VIEW v_provider_rating AS
SELECT
  provider_id,
  ROUND(AVG(stars), 2) AS average_stars,
  COUNT(*)             AS total_reviews
FROM review
WHERE status = 'PUBLISHED'
GROUP BY provider_id;

-- ============================================================
--  DEMO DATA (mirrors DemoDataSeeder)
-- ============================================================

-- 12 reviews: requests 2001..2012, every lifecycle status.
-- i=8 FLAGGED, i=9 REMOVED, i=10 PENDING, i=11 REJECTED.
INSERT INTO review
  (id, request_id, customer_id, provider_id, stars, comment, source, status,
   flag_reason, flagged_by, flagged_at, moderation_comment, moderated_by, moderated_at,
   created_at, updated_at)
VALUES
  ('651f2a3b4c5d6e7f8a9b0001', 2001, 1, 1, 3, 'Travail rapide et soigné, je recommande.',
   'PROVIDER', 'PUBLISHED', NULL, NULL, NULL, NULL, NULL, NULL,
   '2026-11-21 10:00:00.000', '2026-11-21 10:00:00.000'),
  ('651f2a3b4c5d6e7f8a9b0002', 2002, 2, 2, 4, 'Très professionnel, prix correct.',
   'CLIENT', 'PUBLISHED', NULL, NULL, NULL, NULL, NULL, NULL,
   '2026-11-22 10:00:00.000', '2026-11-22 10:00:00.000'),
  ('651f2a3b4c5d6e7f8a9b0003', 2003, 3, 3, 5, 'Diagnostic précis, voiture prête le jour même.',
   'CLIENT', 'PUBLISHED', NULL, NULL, NULL, NULL, NULL, NULL,
   '2026-11-23 10:00:00.000', '2026-11-23 10:00:00.000'),
  ('651f2a3b4c5d6e7f8a9b0004', 2004, 4, 4, 3, 'Bonne communication du début à la fin.',
   'CLIENT', 'PUBLISHED', NULL, NULL, NULL, NULL, NULL, NULL,
   '2026-11-24 10:00:00.000', '2026-11-24 10:00:00.000'),
  ('651f2a3b4c5d6e7f8a9b0005', 2005, 5, 5, 4, 'Le remorquage est arrivé en moins de 30 minutes.',
   'PROVIDER', 'PUBLISHED', NULL, NULL, NULL, NULL, NULL, NULL,
   '2026-11-25 10:00:00.000', '2026-11-25 10:00:00.000'),
  ('651f2a3b4c5d6e7f8a9b0006', 2006, 6, 6, 5, 'Service correct mais l''attente était un peu longue.',
   'CLIENT', 'PUBLISHED', NULL, NULL, NULL, NULL, NULL, NULL,
   '2026-11-26 10:00:00.000', '2026-11-26 10:00:00.000'),
  ('651f2a3b4c5d6e7f8a9b0007', 2007, 1, 1, 3, 'Facture conforme au devis, rien à signaler.',
   'CLIENT', 'PUBLISHED', NULL, NULL, NULL, NULL, NULL, NULL,
   '2026-11-27 10:00:00.000', '2026-11-27 10:00:00.000'),
  ('651f2a3b4c5d6e7f8a9b0008', 2008, 2, 2, 4, 'Mécanicien à l''écoute, excellent suivi.',
   'CLIENT', 'PUBLISHED', NULL, NULL, NULL, NULL, NULL, NULL,
   '2026-11-28 10:00:00.000', '2026-11-28 10:00:00.000'),
  ('651f2a3b4c5d6e7f8a9b0009', 2009, 3, 3, 5, 'Réparation efficace, merci pour le dépannage.',
   'PROVIDER', 'FLAGGED', 'Contenu inapproprié', 1, '2026-11-29 10:00:00.000',
   NULL, NULL, NULL, '2026-11-29 10:00:00.000', '2026-11-29 10:00:00.000'),
  ('651f2a3b4c5d6e7f8a9b0010', 2010, 4, 4, 3, 'Je recommande vivement ce garage.',
   'CLIENT', 'REMOVED', NULL, NULL, NULL,
   'Avis contraire aux conditions d''utilisation', 1, '2026-11-30 10:00:00.000',
   '2026-11-30 10:00:00.000', '2026-11-30 10:00:00.000'),
  ('651f2a3b4c5d6e7f8a9b0011', 2011, 5, 5, 2, 'Prestation non conforme au devis.',
   'CLIENT', 'PENDING', NULL, NULL, NULL, NULL, NULL, NULL,
   '2026-12-01 10:00:00.000', '2026-12-01 10:00:00.000'),
  ('651f2a3b4c5d6e7f8a9b0012', 2012, 6, 6, 1, 'Spam promotionnel.',
   'CLIENT', 'REJECTED', NULL, NULL, NULL, 'Spam', 1, '2026-12-02 10:00:00.000',
   '2026-12-02 10:00:00.000', '2026-12-02 10:00:00.000');

-- The first three reviews received a provider reply.
INSERT INTO review_reply
  (id, review_id, provider_id, message, replied_at, updated_at)
VALUES
  ('652f2a3b4c5d6e7f8a9b0001', '651f2a3b4c5d6e7f8a9b0001', 1,
   'Merci pour votre retour, au plaisir de vous revoir.',
   '2026-11-21 12:00:00.000', '2026-11-21 12:00:00.000'),
  ('652f2a3b4c5d6e7f8a9b0002', '651f2a3b4c5d6e7f8a9b0002', 2,
   'Merci pour votre retour, au plaisir de vous revoir.',
   '2026-11-22 12:00:00.000', '2026-11-22 12:00:00.000'),
  ('652f2a3b4c5d6e7f8a9b0003', '651f2a3b4c5d6e7f8a9b0003', 3,
   'Merci pour votre retour, au plaisir de vous revoir.',
   '2026-11-23 12:00:00.000', '2026-11-23 12:00:00.000');

-- Completed requests 2001..2012 are already reviewed (review_id set).
-- Completed requests 1001..1006 are still available for review.
INSERT INTO completed_request
  (id, request_id, customer_id, provider_id, completed_at, review_id)
VALUES
  ('653f2a3b4c5d6e7f8a9b0001', 2001, 1, 1, '2026-11-21 09:00:00.000', '651f2a3b4c5d6e7f8a9b0001'),
  ('653f2a3b4c5d6e7f8a9b0002', 2002, 2, 2, '2026-11-22 09:00:00.000', '651f2a3b4c5d6e7f8a9b0002'),
  ('653f2a3b4c5d6e7f8a9b0003', 2003, 3, 3, '2026-11-23 09:00:00.000', '651f2a3b4c5d6e7f8a9b0003'),
  ('653f2a3b4c5d6e7f8a9b0004', 2004, 4, 4, '2026-11-24 09:00:00.000', '651f2a3b4c5d6e7f8a9b0004'),
  ('653f2a3b4c5d6e7f8a9b0005', 2005, 5, 5, '2026-11-25 09:00:00.000', '651f2a3b4c5d6e7f8a9b0005'),
  ('653f2a3b4c5d6e7f8a9b0006', 2006, 6, 6, '2026-11-26 09:00:00.000', '651f2a3b4c5d6e7f8a9b0006'),
  ('653f2a3b4c5d6e7f8a9b0007', 2007, 1, 1, '2026-11-27 09:00:00.000', '651f2a3b4c5d6e7f8a9b0007'),
  ('653f2a3b4c5d6e7f8a9b0008', 2008, 2, 2, '2026-11-28 09:00:00.000', '651f2a3b4c5d6e7f8a9b0008'),
  ('653f2a3b4c5d6e7f8a9b0009', 2009, 3, 3, '2026-11-29 09:00:00.000', '651f2a3b4c5d6e7f8a9b0009'),
  ('653f2a3b4c5d6e7f8a9b0010', 2010, 4, 4, '2026-11-30 09:00:00.000', '651f2a3b4c5d6e7f8a9b0010'),
  ('653f2a3b4c5d6e7f8a9b0011', 2011, 5, 5, '2026-12-01 09:00:00.000', '651f2a3b4c5d6e7f8a9b0011'),
  ('653f2a3b4c5d6e7f8a9b0012', 2012, 6, 6, '2026-12-02 09:00:00.000', '651f2a3b4c5d6e7f8a9b0012'),
  ('653f2a3b4c5d6e7f8a9b0101', 1001, 1, 2, '2026-11-28 09:00:00.000', NULL),
  ('653f2a3b4c5d6e7f8a9b0102', 1002, 2, 3, '2026-11-27 09:00:00.000', NULL),
  ('653f2a3b4c5d6e7f8a9b0103', 1003, 3, 4, '2026-11-26 09:00:00.000', NULL),
  ('653f2a3b4c5d6e7f8a9b0104', 1004, 4, 1, '2026-11-25 09:00:00.000', NULL),
  ('653f2a3b4c5d6e7f8a9b0105', 1005, 5, 2, '2026-11-24 09:00:00.000', NULL),
  ('653f2a3b4c5d6e7f8a9b0106', 1006, 6, 3, '2026-11-23 09:00:00.000', NULL);

-- Quick checks
SELECT status, COUNT(*) AS reviews FROM review GROUP BY status ORDER BY status;
SELECT * FROM v_provider_rating ORDER BY provider_id;
