ALTER TABLE `users`
  ADD COLUMN `token_version` INTEGER NOT NULL DEFAULT 0;

DELETE FROM `email_verification_tokens`;
DELETE FROM `password_reset_tokens`;

ALTER TABLE `email_verification_tokens`
  DROP INDEX `email_verification_tokens_token_hash_key`,
  CHANGE COLUMN `token_hash` `code_hash` CHAR(64) NOT NULL,
  ADD COLUMN `attempts` INTEGER NOT NULL DEFAULT 0;

ALTER TABLE `password_reset_tokens`
  DROP INDEX `password_reset_tokens_token_hash_key`,
  CHANGE COLUMN `token_hash` `code_hash` CHAR(64) NOT NULL,
  ADD COLUMN `attempts` INTEGER NOT NULL DEFAULT 0;
