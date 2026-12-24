CREATE TABLE `accounts` (
	`username` text PRIMARY KEY NOT NULL,
	`name` text,
	`role` text,
	`secret` text,
	`enabled` integer DEFAULT 1
);
--> statement-breakpoint
CREATE TABLE `alerts` (
	`id` text PRIMARY KEY NOT NULL,
	`subscription` text
);
--> statement-breakpoint
CREATE TABLE `hotel` (
	`id` integer PRIMARY KEY NOT NULL,
	`data` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`username` text,
	`until` integer
);
--> statement-breakpoint
CREATE TABLE `throttle` (
	`id` text PRIMARY KEY NOT NULL,
	`counter` integer
);
