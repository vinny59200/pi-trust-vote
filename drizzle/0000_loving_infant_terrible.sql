CREATE TABLE `cadences` (
	`id` integer PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`target` real DEFAULT 4 NOT NULL,
	CONSTRAINT "target_valid" CHECK("cadences"."target" between 0 and 5)
);
--> statement-breakpoint
CREATE TABLE `team_members` (
	`id` integer PRIMARY KEY NOT NULL,
	`display_name` text NOT NULL,
	`role` text NOT NULL,
	CONSTRAINT "role_valid" CHECK("team_members"."role" in ('DEV','PO','TEST'))
);
--> statement-breakpoint
CREATE TABLE `votes` (
	`cadence_id` integer NOT NULL,
	`member_id` integer NOT NULL,
	`confidence_score` real NOT NULL,
	`comment` text DEFAULT '' NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`cadence_id`, `member_id`),
	FOREIGN KEY (`cadence_id`) REFERENCES `cadences`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`member_id`) REFERENCES `team_members`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "score_valid" CHECK("votes"."confidence_score" between 0 and 5 and cast("votes"."confidence_score"*2 as integer)="votes"."confidence_score"*2),
	CONSTRAINT "length_valid" CHECK(length("votes"."comment")<=500)
);
