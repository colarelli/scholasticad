-- Schema database per sistema di link condivisibili ScholastiCAD
-- Import into the dedicated database configured for the ScholastiCAD Share backend

-- Tabella per progetti condivisi (dati JSON crittografati)
CREATE TABLE IF NOT EXISTS `shared_projects` (
  `id` VARCHAR(32) NOT NULL PRIMARY KEY COMMENT 'ID univoco del progetto (generato client-side)',
  `encrypted_data` LONGBLOB NOT NULL COMMENT 'Dati progetto crittografati (JSON)',
  `iv` VARBINARY(16) NOT NULL COMMENT 'Initialization Vector per crittografia AES-GCM',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'Data creazione',
  `expires_at` TIMESTAMP NULL DEFAULT NULL COMMENT 'Data scadenza (NULL = senza scadenza)',
  `size_bytes` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Dimensione dati originali in bytes',
  `access_count` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Numero di accessi al link',
  `last_accessed` TIMESTAMP NULL DEFAULT NULL COMMENT 'Ultimo accesso',
  INDEX `idx_created` (`created_at`),
  INDEX `idx_expires` (`expires_at`),
  INDEX `idx_last_accessed` (`last_accessed`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Progetti condivisi - dati JSON crittografati';

-- Tabella per file binari associati ai progetti (STL, OBJ, immagini, etc.)
CREATE TABLE IF NOT EXISTS `shared_files` (
  `id` VARCHAR(32) NOT NULL PRIMARY KEY COMMENT 'ID univoco del file (fileId)',
  `project_id` VARCHAR(32) NOT NULL COMMENT 'ID progetto di riferimento',
  `encrypted_file` LONGBLOB NOT NULL COMMENT 'File crittografato',
  `iv` VARBINARY(16) NOT NULL COMMENT 'IV per questo file',
  `mime_type` VARCHAR(100) NOT NULL COMMENT 'Tipo MIME (model/stl, image/png, etc.)',
  `original_size` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Dimensione originale',
  `encrypted_size` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Dimensione crittografata',
  `file_name` VARCHAR(255) NULL DEFAULT NULL COMMENT 'Nome file originale',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_project` (`project_id`),
  FOREIGN KEY (`project_id`) REFERENCES `shared_projects`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='File binari associati ai progetti';

-- Tabella per statistiche e cleanup (opzionale)
CREATE TABLE IF NOT EXISTS `shared_stats` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `date` DATE NOT NULL,
  `projects_created` INT UNSIGNED NOT NULL DEFAULT 0,
  `projects_accessed` INT UNSIGNED NOT NULL DEFAULT 0,
  `files_uploaded` INT UNSIGNED NOT NULL DEFAULT 0,
  `total_size_bytes` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  UNIQUE KEY `idx_date` (`date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Statistiche giornaliere';

