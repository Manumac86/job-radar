CREATE TABLE `company_aliases` (
	`normalized_name` text PRIMARY KEY NOT NULL,
	`company_id` integer NOT NULL,
	FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `company_events` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`company_id` integer NOT NULL,
	`kind` text NOT NULL,
	`message` text NOT NULL,
	`data` text DEFAULT '{}' NOT NULL,
	`at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `company_events_company_idx` ON `company_events` (`company_id`,`at`);--> statement-breakpoint
ALTER TABLE `companies` ADD `target_status` text;--> statement-breakpoint
ALTER TABLE `companies` ADD `market` text;--> statement-breakpoint
ALTER TABLE `companies` ADD `careers_url` text;--> statement-breakpoint
ALTER TABLE `companies` ADD `ats` text;--> statement-breakpoint
ALTER TABLE `companies` ADD `ats_slug` text;--> statement-breakpoint
ALTER TABLE `companies` ADD `hq_country` text;--> statement-breakpoint
ALTER TABLE `companies` ADD `hq_city` text;--> statement-breakpoint
ALTER TABLE `companies` ADD `sector` text;--> statement-breakpoint
ALTER TABLE `companies` ADD `size` text;--> statement-breakpoint
ALTER TABLE `companies` ADD `work_mode` text;--> statement-breakpoint
ALTER TABLE `companies` ADD `fit` integer;--> statement-breakpoint
ALTER TABLE `companies` ADD `fit_reason` text;--> statement-breakpoint
ALTER TABLE `companies` ADD `hiring_route` text;--> statement-breakpoint
ALTER TABLE `companies` ADD `remote_from_home` text;--> statement-breakpoint
ALTER TABLE `companies` ADD `sponsorship` text;--> statement-breakpoint
ALTER TABLE `companies` ADD `relocation` text;--> statement-breakpoint
ALTER TABLE `companies` ADD `hiring_evidence` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `companies` ADD `note` text;--> statement-breakpoint
ALTER TABLE `companies` ADD `updated_at` integer;