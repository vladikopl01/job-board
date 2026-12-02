CREATE TABLE `board_refresh_settings` (
	`id` integer PRIMARY KEY NOT NULL,
	`amount` integer NOT NULL,
	`unit` text NOT NULL,
	CONSTRAINT "board_refresh_settings_singleton" CHECK("board_refresh_settings"."id" = 1)
);
