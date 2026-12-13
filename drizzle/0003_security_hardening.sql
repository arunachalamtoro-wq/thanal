ALTER TABLE `routines` ADD `ownerId` int;
--> statement-breakpoint
ALTER TABLE `routines` ADD CONSTRAINT `routines_ownerId_users_id_fk` FOREIGN KEY (`ownerId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `triggerLogs` ADD `ownerId` int;
--> statement-breakpoint
ALTER TABLE `triggerLogs` ADD `clientSyncId` varchar(64);
--> statement-breakpoint
ALTER TABLE `triggerLogs` ADD CONSTRAINT `triggerLogs_ownerId_users_id_fk` FOREIGN KEY (`ownerId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `triggerLogs` ADD CONSTRAINT `triggerLogs_owner_sync_idx` UNIQUE(`ownerId`,`clientSyncId`);
--> statement-breakpoint
ALTER TABLE `carePassports` ADD `ownerId` int;
--> statement-breakpoint
ALTER TABLE `carePassports` ADD CONSTRAINT `carePassports_ownerId_unique` UNIQUE(`ownerId`);
--> statement-breakpoint
ALTER TABLE `carePassports` ADD CONSTRAINT `carePassports_ownerId_users_id_fk` FOREIGN KEY (`ownerId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `archivedCards` ADD `ownerId` int;
--> statement-breakpoint
ALTER TABLE `archivedCards` ADD `includeEmergencyContact` boolean NOT NULL DEFAULT false;
--> statement-breakpoint
ALTER TABLE `archivedCards` DROP COLUMN `publicUrl`;
--> statement-breakpoint
ALTER TABLE `archivedCards` ADD CONSTRAINT `archivedCards_ownerId_users_id_fk` FOREIGN KEY (`ownerId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `sharedPassports` ADD `ownerId` int;
--> statement-breakpoint
ALTER TABLE `sharedPassports` MODIFY COLUMN `token` varchar(64) NOT NULL;
--> statement-breakpoint
ALTER TABLE `sharedPassports` MODIFY COLUMN `accessPin` varchar(255);
--> statement-breakpoint
ALTER TABLE `sharedPassports` ADD `failedPinAttempts` int NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE `sharedPassports` ADD `pinLockedUntil` timestamp;
--> statement-breakpoint
ALTER TABLE `sharedPassports` ADD `lastAccessedAt` timestamp;
--> statement-breakpoint
ALTER TABLE `sharedPassports` ADD CONSTRAINT `sharedPassports_ownerId_users_id_fk` FOREIGN KEY (`ownerId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
CREATE TABLE `passportAuditLogs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`ownerId` int,
	`shareId` int,
	`tokenFingerprint` varchar(64) NOT NULL,
	`eventType` varchar(48) NOT NULL,
	`ipHash` varchar(64),
	`success` boolean NOT NULL,
	`reason` varchar(120),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `passportAuditLogs_id` PRIMARY KEY(`id`)
);
