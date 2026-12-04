PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_types` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`project_id` text NOT NULL,
	`colour_hex` integer NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `__new_types`("id", "title", "project_id", "colour_hex") SELECT "id", "title", "project_id", "colour_hex" FROM `types`;--> statement-breakpoint
DROP TABLE `types`;--> statement-breakpoint
ALTER TABLE `__new_types` RENAME TO `types`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE TABLE `__new_issues` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`description` text NOT NULL,
	`context` text NOT NULL,
	`column_id` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`due_date` text,
	`assignee_id` text,
	`importance_weight` text DEFAULT 'medium' NOT NULL,
	`position` real DEFAULT 0 NOT NULL,
	`type_id` text NOT NULL,
	FOREIGN KEY (`column_id`) REFERENCES `columns`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`assignee_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`type_id`) REFERENCES `types`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `__new_issues`("id", "name", "description", "context", "column_id", "created_at", "updated_at", "due_date", "assignee_id", "importance_weight", "position", "type_id") SELECT "id", "name", "description", "context", "column_id", "created_at", "updated_at", "due_date", "assignee_id", "importance_weight", "position", "type_id" FROM `issues`;--> statement-breakpoint
DROP TABLE `issues`;--> statement-breakpoint
ALTER TABLE `__new_issues` RENAME TO `issues`;