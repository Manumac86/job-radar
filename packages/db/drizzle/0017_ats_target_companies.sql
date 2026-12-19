ALTER TABLE `companies` ADD `poll_board` integer DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `companies` ADD `board_read_at` integer;--> statement-breakpoint
ALTER TABLE `companies` ADD `board_open_roles` integer;--> statement-breakpoint
ALTER TABLE `companies` ADD `board_error` text;