CREATE TABLE `agent_settings` (
	`id` integer PRIMARY KEY NOT NULL,
	`reserve` integer,
	CONSTRAINT "agent_settings_singleton" CHECK("agent_settings"."id" = 1),
	CONSTRAINT "agent_reserve_range" CHECK("agent_settings"."reserve" BETWEEN 0 AND 100)
);
--> statement-breakpoint
CREATE TABLE `profile_groups` (
	`id` text PRIMARY KEY NOT NULL,
	`position` integer NOT NULL,
	`revision` integer NOT NULL,
	`section_id` text NOT NULL,
	`title` text NOT NULL,
	FOREIGN KEY (`section_id`) REFERENCES `profile_sections`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `profile_groups_order` ON `profile_groups` (`section_id`,`position`);--> statement-breakpoint
CREATE UNIQUE INDEX `profile_groups_section_id_id_unique` ON `profile_groups` (`section_id`,`id`);--> statement-breakpoint
CREATE TABLE `profile_sections` (
	`id` text PRIMARY KEY NOT NULL,
	`position` integer NOT NULL,
	`revision` integer NOT NULL,
	`title` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `profile_sections_title_unique` ON `profile_sections` (`title`);--> statement-breakpoint
CREATE TABLE `profile_state` (
	`id` integer PRIMARY KEY NOT NULL,
	`revision` integer NOT NULL,
	`last_manual_revision` integer NOT NULL,
	`last_correction_revision` integer NOT NULL,
	CONSTRAINT "profile_state_singleton" CHECK("profile_state"."id" = 1)
);
--> statement-breakpoint
CREATE TABLE `profile_statements` (
	`id` text PRIMARY KEY NOT NULL,
	`position` integer NOT NULL,
	`revision` integer NOT NULL,
	`section_id` text NOT NULL,
	`group_id` text,
	`title` text,
	`start_date` text,
	`end_date` text,
	`text` text NOT NULL,
	`manual` integer NOT NULL,
	FOREIGN KEY (`section_id`) REFERENCES `profile_sections`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`section_id`,`group_id`) REFERENCES `profile_groups`(`section_id`,`id`) ON UPDATE cascade ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `profile_statements_order` ON `profile_statements` (`section_id`,`group_id`,`position`);--> statement-breakpoint
CREATE TABLE `profile_sources` (
	`id` text PRIMARY KEY NOT NULL,
	`kind` text NOT NULL,
	`label` text NOT NULL,
	`value` text NOT NULL,
	`created_at` text NOT NULL,
	`disconnected_at` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `profile_sources_active_identity` ON `profile_sources` (`kind`,`value`) WHERE "profile_sources"."disconnected_at" is null;--> statement-breakpoint
CREATE TABLE `examined_evidence` (
	`fingerprint` text PRIMARY KEY NOT NULL
);
--> statement-breakpoint
CREATE TABLE `interview_messages` (
	`sequence` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`interview_id` text NOT NULL,
	`request_id` text,
	`role` text NOT NULL,
	`text` text NOT NULL,
	`changes` text,
	`profile_revision` integer NOT NULL,
	FOREIGN KEY (`interview_id`) REFERENCES `profile_interviews`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `interview_messages_request_id_unique` ON `interview_messages` (`request_id`);--> statement-breakpoint
CREATE INDEX `interview_history` ON `interview_messages` (`interview_id`,`sequence`);--> statement-breakpoint
CREATE TABLE `interview_suggestions` (
	`id` text PRIMARY KEY NOT NULL,
	`interview_id` text NOT NULL,
	`description` text NOT NULL,
	`change` text NOT NULL,
	FOREIGN KEY (`interview_id`) REFERENCES `profile_interviews`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `interview_suggestions_by_topic` ON `interview_suggestions` (`interview_id`);--> statement-breakpoint
CREATE TABLE `profile_interviews` (
	`id` text PRIMARY KEY NOT NULL,
	`topic` text NOT NULL,
	`target_id` text,
	`updated_at` integer NOT NULL,
	`version` integer DEFAULT 0 NOT NULL,
	`profile_revision` integer DEFAULT 0 NOT NULL,
	`ready_to_finish` integer DEFAULT false NOT NULL,
	`state` text DEFAULT 'waiting' NOT NULL,
	`detail` text,
	`owner` text,
	`lease_until` integer,
	`task` text,
	`research` text
);
