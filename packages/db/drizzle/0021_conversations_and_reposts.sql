CREATE TABLE `conversation_applications` (
	`conversation_id` integer NOT NULL,
	`application_id` integer NOT NULL,
	FOREIGN KEY (`conversation_id`) REFERENCES `conversations`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`application_id`) REFERENCES `applications`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `conversation_applications_uq` ON `conversation_applications` (`conversation_id`,`application_id`);--> statement-breakpoint
CREATE INDEX `conversation_applications_app_idx` ON `conversation_applications` (`application_id`);--> statement-breakpoint
CREATE TABLE `conversations` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`occurred_on` text NOT NULL,
	`kind` text NOT NULL,
	`person_id` integer,
	`note` text,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	FOREIGN KEY (`person_id`) REFERENCES `people`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `conversations_day_idx` ON `conversations` (`occurred_on`);--> statement-breakpoint
CREATE TABLE `repost_decisions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`offer_a` integer NOT NULL,
	`offer_b` integer NOT NULL,
	`decision` text NOT NULL,
	`at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `repost_decisions_pair_uq` ON `repost_decisions` (`offer_a`,`offer_b`);--> statement-breakpoint
ALTER TABLE `offers` ADD `merged_into` integer;