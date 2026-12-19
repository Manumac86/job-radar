CREATE TABLE `story_suggestions` (
	`offer_id` integer PRIMARY KEY NOT NULL,
	`items` text NOT NULL,
	`bank_hash` text NOT NULL,
	`score_id` integer,
	`model` text,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	FOREIGN KEY (`offer_id`) REFERENCES `offers`(`id`) ON UPDATE no action ON DELETE cascade
);
