ALTER TABLE `team_members` ADD `name_key` text;--> statement-breakpoint
ALTER TABLE `team_members` ADD `squad` text;--> statement-breakpoint
ALTER TABLE `team_members` ADD `identity` text;--> statement-breakpoint
CREATE UNIQUE INDEX `member_name` ON `team_members` (`name_key`);