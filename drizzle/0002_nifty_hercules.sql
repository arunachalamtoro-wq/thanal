CREATE TABLE `sharedPassports` (
	`id` int AUTO_INCREMENT NOT NULL,
	`token` varchar(32) NOT NULL,
	`displayName` varchar(120) NOT NULL,
	`communicationStyleEn` text NOT NULL,
	`communicationStyleMl` text NOT NULL,
	`triggersJson` text NOT NULL,
	`calmersJson` text NOT NULL,
	`emergencyContact` varchar(160),
	`includeEmergencyContact` boolean NOT NULL DEFAULT false,
	`accessPin` varchar(16),
	`expiresAt` timestamp NOT NULL,
	`revoked` boolean NOT NULL DEFAULT false,
	`scanCount` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `sharedPassports_id` PRIMARY KEY(`id`),
	CONSTRAINT `sharedPassports_token_unique` UNIQUE(`token`)
);
