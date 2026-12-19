CREATE TABLE `contact_log` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`person_id` integer NOT NULL,
	`company_id` integer,
	`offer_id` integer,
	`occurred_on` text NOT NULL,
	`channel` text NOT NULL,
	`kind` text NOT NULL,
	`note` text,
	`reminded_at` integer,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	FOREIGN KEY (`person_id`) REFERENCES `people`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`offer_id`) REFERENCES `offers`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `contact_log_person_idx` ON `contact_log` (`person_id`);--> statement-breakpoint
CREATE INDEX `contact_log_company_idx` ON `contact_log` (`company_id`);--> statement-breakpoint
CREATE INDEX `contact_log_day_idx` ON `contact_log` (`occurred_on`);--> statement-breakpoint
CREATE TABLE `outreach_drafts` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`company_id` integer NOT NULL,
	`offer_id` integer,
	`audience` text NOT NULL,
	`version` integer NOT NULL,
	`connection_note` text NOT NULL,
	`message` text NOT NULL,
	`verify` text DEFAULT '[]' NOT NULL,
	`shortened` integer DEFAULT false NOT NULL,
	`instruction` text,
	`model` text,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`offer_id`) REFERENCES `offers`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `outreach_drafts_company_idx` ON `outreach_drafts` (`company_id`,`offer_id`,`audience`);--> statement-breakpoint
ALTER TABLE `people` ADD `kind` text;