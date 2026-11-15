
CREATE TABLE `users` (
                         `id` text PRIMARY KEY NOT NULL,
                         `first_name` text NOT NULL,
                         `last_name` text NOT NULL,
                         `email` text NOT NULL,
                         `password` text NOT NULL,
                         `created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_email_unique` ON `users` (`email`);
--> statement-breakpoint
CREATE TABLE `posts` (
                         `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
                         `title` text NOT NULL,
                         `body` text DEFAULT '' NOT NULL,
                         `published` integer DEFAULT false NOT NULL,
                         `author_id` text NOT NULL,
                         `created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
                         FOREIGN KEY (`author_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
