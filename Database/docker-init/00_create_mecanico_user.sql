-- Auto-executed on first boot of mysql-core container only (does not touch local WampServer)
CREATE USER IF NOT EXISTS 'mecanico'@'%' IDENTIFIED WITH caching_sha2_password BY 'mecanico';
CREATE USER IF NOT EXISTS 'mecanico'@'localhost' IDENTIFIED WITH caching_sha2_password BY 'mecanico';
GRANT ALL PRIVILEGES ON `mecanico_%`.* TO 'mecanico'@'%';
GRANT ALL PRIVILEGES ON `mecanico_%`.* TO 'mecanico'@'localhost';
FLUSH PRIVILEGES;
