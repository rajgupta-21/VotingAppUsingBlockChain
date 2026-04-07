-- CreateTable: users
CREATE TABLE IF NOT EXISTS `users` (
  `id`             VARCHAR(191) NOT NULL,
  `email`          VARCHAR(191) NOT NULL,
  `password_hash`  VARCHAR(191) NOT NULL,
  `wallet_address` VARCHAR(191) NULL,
  `display_name`   VARCHAR(191) NULL,
  `avatar_url`     VARCHAR(191) NULL,
  `role`           ENUM('ADMIN','ORGANIZER','VOTER') NOT NULL DEFAULT 'VOTER',
  `is_verified`    BOOLEAN NOT NULL DEFAULT false,
  `created_at`     DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at`     DATETIME(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE INDEX `users_email_key`(`email`),
  UNIQUE INDEX `users_wallet_address_key`(`wallet_address`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable: sessions
CREATE TABLE IF NOT EXISTS `sessions` (
  `id`          VARCHAR(191) NOT NULL,
  `user_id`     VARCHAR(191) NOT NULL,
  `token_hash`  VARCHAR(191) NOT NULL,
  `expires_at`  DATETIME(3) NOT NULL,
  `ip_address`  VARCHAR(191) NULL,
  `user_agent`  TEXT NULL,
  `created_at`  DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE INDEX `sessions_token_hash_key`(`token_hash`),
  INDEX `sessions_user_id_idx`(`user_id`),
  CONSTRAINT `sessions_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable: elections
CREATE TABLE IF NOT EXISTS `elections` (
  `id`              VARCHAR(191) NOT NULL,
  `contract_id`     INT NOT NULL,
  `title`           VARCHAR(191) NOT NULL,
  `description`     TEXT NOT NULL,
  `banner_url`      VARCHAR(191) NULL,
  `status`          ENUM('PENDING','ACTIVE','CLOSED','CANCELLED') NOT NULL DEFAULT 'PENDING',
  `start_time`      DATETIME(3) NOT NULL,
  `end_time`        DATETIME(3) NOT NULL,
  `creator_id`      VARCHAR(191) NOT NULL,
  `tx_hash`         VARCHAR(191) NULL,
  `allow_delegation` BOOLEAN NOT NULL DEFAULT false,
  `is_restricted`   BOOLEAN NOT NULL DEFAULT false,
  `total_votes`     INT NOT NULL DEFAULT 0,
  `created_at`      DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at`      DATETIME(3) NOT NULL,
  PRIMARY KEY (`id`),
  INDEX `elections_status_idx`(`status`),
  INDEX `elections_creator_id_idx`(`creator_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable: candidates
CREATE TABLE IF NOT EXISTS `candidates` (
  `id`           VARCHAR(191) NOT NULL,
  `election_id`  VARCHAR(191) NOT NULL,
  `contract_id`  INT NOT NULL,
  `name`         VARCHAR(191) NOT NULL,
  `description`  TEXT NOT NULL,
  `image_url`    VARCHAR(191) NULL,
  `image_hash`   VARCHAR(191) NULL,
  `vote_count`   INT NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  INDEX `candidates_election_id_idx`(`election_id`),
  CONSTRAINT `candidates_election_id_fkey` FOREIGN KEY (`election_id`) REFERENCES `elections`(`id`) ON DELETE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable: audit_logs
CREATE TABLE IF NOT EXISTS `audit_logs` (
  `id`           VARCHAR(191) NOT NULL,
  `user_id`      VARCHAR(191) NULL,
  `election_id`  VARCHAR(191) NULL,
  `action`       VARCHAR(191) NOT NULL,
  `metadata`     JSON NULL,
  `ip_address`   VARCHAR(191) NULL,
  `tx_hash`      VARCHAR(191) NULL,
  `created_at`   DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  INDEX `audit_logs_user_id_idx`(`user_id`),
  INDEX `audit_logs_election_id_idx`(`election_id`),
  INDEX `audit_logs_created_at_idx`(`created_at`),
  CONSTRAINT `audit_logs_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE SET NULL,
  CONSTRAINT `audit_logs_election_id_fkey` FOREIGN KEY (`election_id`) REFERENCES `elections`(`id`) ON DELETE SET NULL
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
