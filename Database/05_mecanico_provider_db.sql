SET NAMES utf8mb4;
CREATE DATABASE IF NOT EXISTS `mecanico_provider_db` CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
USE `mecanico_provider_db`;

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS `service_offerings`;
DROP TABLE IF EXISTS `availability_slots`;
DROP TABLE IF EXISTS `providers`;
SET FOREIGN_KEY_CHECKS = 1;

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";

CREATE TABLE `availability_slots` (
  `id` bigint(20) NOT NULL,
  `available_24h` bit(1) NOT NULL,
  `close_time` time(6) DEFAULT NULL,
  `day_of_week` int(11) NOT NULL,
  `open_time` time(6) DEFAULT NULL,
  `provider_id` bigint(20) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

INSERT INTO `availability_slots` (`id`, `available_24h`, `close_time`, `day_of_week`, `open_time`, `provider_id`) VALUES
(1, b'0', '19:00:00.000000', 1, '08:30:00.000000', 1),
(2, b'0', '19:00:00.000000', 2, '08:30:00.000000', 1),
(3, b'0', '19:00:00.000000', 3, '08:30:00.000000', 1),
(4, b'0', '19:00:00.000000', 4, '08:30:00.000000', 1),
(5, b'0', '19:00:00.000000', 5, '08:30:00.000000', 1),
(6, b'0', '19:00:00.000000', 6, '08:30:00.000000', 1),
(14, b'1', NULL, 1, NULL, 3),
(15, b'1', NULL, 2, NULL, 3),
(16, b'1', NULL, 3, NULL, 3),
(17, b'1', NULL, 4, NULL, 3),
(18, b'1', NULL, 5, NULL, 3),
(19, b'1', NULL, 6, NULL, 3),
(20, b'1', NULL, 7, NULL, 3),
(21, b'0', '23:00:00.000000', 1, '06:00:00.000000', 4),
(22, b'0', '23:00:00.000000', 2, '06:00:00.000000', 4),
(23, b'0', '23:00:00.000000', 3, '06:00:00.000000', 4),
(24, b'0', '23:00:00.000000', 4, '06:00:00.000000', 4),
(25, b'0', '23:00:00.000000', 5, '06:00:00.000000', 4),
(26, b'0', '23:00:00.000000', 6, '06:00:00.000000', 4),
(27, b'0', '23:00:00.000000', 7, '06:00:00.000000', 4),
(28, b'1', NULL, 1, NULL, 5),
(29, b'1', NULL, 2, NULL, 5),
(30, b'1', NULL, 3, NULL, 5),
(31, b'1', NULL, 4, NULL, 5),
(32, b'1', NULL, 5, NULL, 5),
(33, b'1', NULL, 6, NULL, 5),
(34, b'1', NULL, 7, NULL, 5),
(91, b'1', NULL, 1, NULL, 12),
(92, b'1', NULL, 2, NULL, 12),
(93, b'1', NULL, 3, NULL, 12),
(94, b'1', NULL, 4, NULL, 12),
(95, b'1', NULL, 5, NULL, 12),
(96, b'1', NULL, 6, NULL, 12),
(97, b'1', NULL, 7, NULL, 12);

CREATE TABLE `providers` (
  `id` bigint(20) NOT NULL,
  `address` varchar(255) DEFAULT NULL,
  `available` bit(1) NOT NULL,
  `city` varchar(100) DEFAULT NULL,
  `created_at` datetime(6) DEFAULT NULL,
  `description` text DEFAULT NULL,
  `email` varchar(120) DEFAULT NULL,
  `latitude` double DEFAULT NULL,
  `longitude` double DEFAULT NULL,
  `name` varchar(255) NOT NULL,
  `phone` varchar(50) DEFAULT NULL,
  `price` decimal(10,2) DEFAULT NULL,
  `rating_avg` double DEFAULT NULL,
  `rating_count` int(11) DEFAULT NULL,
  `status` enum('ACTIVE','INACTIVE','SUSPENDED') NOT NULL,
  `type` enum('MECHANIC','TOWING','FUEL','EV_CHARGING','PARKING') NOT NULL,
  `updated_at` datetime(6) DEFAULT NULL,
  `user_id` varchar(255) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

INSERT INTO `providers` (`id`, `address`, `available`, `city`, `created_at`, `description`, `email`, `latitude`, `longitude`, `name`, `phone`, `price`, `rating_avg`, `rating_count`, `status`, `type`, `updated_at`, `user_id`) VALUES
(1, '24 avenue Habib Bourguib', b'1', 'Tunis', '2026-11-19 17:45:02.000000', 'Atelier de mécanique générale, vidange rapide, freins et diagnostic valise multimarque.', 'contact@autofix.tn', 36.8065, 10.1815, 'AutoFix Mécanique Rapide', '+216 20 123 456', 120.00, 4.8, 43, 'ACTIVE', 'MECHANIC', '2026-11-20 00:45:25.000000', 'user-mech-01'),
(3, 'Tunisia Mall, Avenue Mohamed 5', b'1', 'L\'Ariana', '2026-11-19 17:45:02.000000', 'Bornes de recharge ultra-rapides CCS2 et Type 2 jusqu\'à 150kW avec espace café détente.', 'contact@volthub.tn', 36.8619, 10.1963, 'VoltHub Recharge électrique', '+216 50 445 566', 45.00, 4.7, 34, 'ACTIVE', 'EV_CHARGING', '2026-11-20 00:45:37.000000', 'user-ev-03'),
(4, 'Rue du Lac, Les Berges du Lac', b'1', 'Tunis', '2026-11-19 17:45:02.000000', 'Livraison d\'urgence de carburant (Sans Plomb & Diesel) directement à votre emplacement.', 'assistance@carbumobile.tn', 36.8383, 10.2371, 'CarbuMobile Express', '+216 26 112 233', 80.00, 4.2, 32, 'ACTIVE', 'FUEL', '2026-11-20 00:45:35.000000', 'user-fuel-04'),
(5, 'Place Pasteur', b'1', 'Tunis', '2026-11-19 17:45:02.000000', 'Parking souterrain vidéo-surveillé 24/7, gardiennage et bornes de recharge disponibles.', 'info@centralparkauto.tn', 36.8448, 10.1895, 'Central Park Auto Sécurisé', '+216 71 778 899', 12.00, 4.5, 57, 'ACTIVE', 'PARKING', '2026-11-20 00:25:56.000000', 'user-park-05'),
(12, 'Route de Tunis, Sousse', b'1', 'Sousse', '2026-11-20 00:42:35.000000', 'Remorquage rapide à Sousse et dans le Sahel, disponible 24h/24 pour pannes et accidents.', 'contact@sousse-depannage.tn', 35.8256, 10.63699, 'Sousse Dépannage Express', '+216 73 220 440', 150.00, 4.7, 18, 'ACTIVE', 'TOWING', '2026-11-20 00:42:35.000000', 'user-tow-sousse-06');

CREATE TABLE `service_offerings` (
  `id` bigint(20) NOT NULL,
  `active` bit(1) NOT NULL,
  `base_price` decimal(10,2) DEFAULT NULL,
  `estimated_duration` int(11) DEFAULT NULL,
  `price_per_km` decimal(10,2) DEFAULT NULL,
  `service_type` enum('OIL_CHANGE','TIRE_REPAIR','TOWING_LOCAL','TOWING_LONG','BATTERY_JUMP','EV_CHARGE_FAST','EV_CHARGE_SLOW') NOT NULL,
  `provider_id` bigint(20) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

INSERT INTO `service_offerings` (`id`, `active`, `base_price`, `estimated_duration`, `price_per_km`, `service_type`, `provider_id`) VALUES
(1, b'1', 150.00, 35, 0.00, 'OIL_CHANGE', 1),
(2, b'1', 80.00, 20, 0.00, 'TIRE_REPAIR', 1),
(3, b'1', 120.00, 25, 5.00, 'BATTERY_JUMP', 1),
(7, b'1', 120.00, 30, 0.00, 'EV_CHARGE_FAST', 3),
(8, b'1', 60.00, 90, 0.00, 'EV_CHARGE_SLOW', 3),
(9, b'1', 100.00, 25, 8.00, 'BATTERY_JUMP', 4),
(10, b'1', 150.00, 35, 10.00, 'TOWING_LOCAL', 12),
(11, b'1', 280.00, 75, 8.00, 'TOWING_LONG', 12),
(12, b'1', 90.00, 20, 5.00, 'BATTERY_JUMP', 12);

ALTER TABLE `availability_slots`
  ADD PRIMARY KEY (`id`),
  ADD KEY `FKd8isjd18itqwgljgya6gxe348` (`provider_id`);

ALTER TABLE `providers`
  ADD PRIMARY KEY (`id`);

ALTER TABLE `service_offerings`
  ADD PRIMARY KEY (`id`),
  ADD KEY `FK2a4yawxu6r3cp9nh4hnh3ux57` (`provider_id`);

ALTER TABLE `availability_slots`
  MODIFY `id` bigint(20) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=105;

ALTER TABLE `providers`
  MODIFY `id` bigint(20) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=14;

ALTER TABLE `service_offerings`
  MODIFY `id` bigint(20) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=13;

ALTER TABLE `availability_slots`
  ADD CONSTRAINT `FKd8isjd18itqwgljgya6gxe348` FOREIGN KEY (`provider_id`) REFERENCES `providers` (`id`);

ALTER TABLE `service_offerings`
  ADD CONSTRAINT `FK2a4yawxu6r3cp9nh4hnh3ux57` FOREIGN KEY (`provider_id`) REFERENCES `providers` (`id`);

COMMIT;
