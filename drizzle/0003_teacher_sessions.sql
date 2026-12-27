CREATE TABLE IF NOT EXISTS `teacher_sessions` (
	`token_hash` text PRIMARY KEY NOT NULL,
	`teacher_id` integer NOT NULL,
	`expires_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `login_attempts` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`attempt_key` text NOT NULL,
	`attempted_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `login_attempts_key_idx` ON `login_attempts` (`attempt_key`);
