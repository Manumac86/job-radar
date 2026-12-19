ALTER TABLE `offers` ADD `eligibility` text;--> statement-breakpoint
ALTER TABLE `offers` ADD `market` text;--> statement-breakpoint
CREATE INDEX `offers_eligibility_idx` ON `offers` (`eligibility`);--> statement-breakpoint
CREATE INDEX `offers_market_idx` ON `offers` (`market`);--> statement-breakpoint
ALTER TABLE `scores` ADD `scoring_version` integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `scores` ADD `eligibility` text;--> statement-breakpoint
ALTER TABLE `scores` ADD `eligibility_evidence` text;--> statement-breakpoint
ALTER TABLE `scores` ADD `eligibility_signals` text;--> statement-breakpoint
ALTER TABLE `scores` ADD `market` text;--> statement-breakpoint
ALTER TABLE `scores` ADD `cap_reason` text;--> statement-breakpoint
ALTER TABLE `scores` ADD `eligibility_penalty` integer DEFAULT 0 NOT NULL;