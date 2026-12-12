CREATE TABLE `archivedCards` (
	`id` int AUTO_INCREMENT NOT NULL,
	`titleEn` varchar(200) NOT NULL,
	`titleMl` varchar(200) NOT NULL,
	`routineSlug` varchar(96) NOT NULL,
	`cardType` varchar(32) NOT NULL DEFAULT 'routine-a4',
	`storageKey` varchar(255) NOT NULL,
	`publicUrl` varchar(512) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `archivedCards_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `carePassports` (
	`id` int AUTO_INCREMENT NOT NULL,
	`profileKey` varchar(64) NOT NULL,
	`displayName` varchar(120) NOT NULL,
	`preferredLanguage` varchar(8) NOT NULL DEFAULT 'ml',
	`communicationStyleEn` text NOT NULL,
	`communicationStyleMl` text NOT NULL,
	`emergencyContact` varchar(160) NOT NULL,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `carePassports_id` PRIMARY KEY(`id`),
	CONSTRAINT `carePassports_profileKey_unique` UNIQUE(`profileKey`)
);
--> statement-breakpoint
CREATE TABLE `routines` (
	`id` int AUTO_INCREMENT NOT NULL,
	`slug` varchar(96) NOT NULL,
	`nameEn` varchar(200) NOT NULL,
	`nameMl` varchar(200) NOT NULL,
	`context` enum('home','school','transit','hospital') NOT NULL DEFAULT 'home',
	`stepsJson` text NOT NULL,
	`createdBy` varchar(64) NOT NULL DEFAULT 'caregiver',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `routines_id` PRIMARY KEY(`id`),
	CONSTRAINT `routines_slug_unique` UNIQUE(`slug`)
);
--> statement-breakpoint
CREATE TABLE `triggerLogs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`profileKey` varchar(64) NOT NULL DEFAULT 'default',
	`triggerTag` varchar(160) NOT NULL,
	`calmerTag` varchar(160) NOT NULL,
	`effectiveness` int NOT NULL DEFAULT 3,
	`context` enum('home','school','transit','hospital') NOT NULL DEFAULT 'home',
	`loggedBy` varchar(64) NOT NULL DEFAULT 'Caregiver',
	`note` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `triggerLogs_id` PRIMARY KEY(`id`)
);
