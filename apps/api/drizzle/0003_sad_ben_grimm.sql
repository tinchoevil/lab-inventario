CREATE TABLE `lab_tokens` (
	`id` text PRIMARY KEY NOT NULL,
	`institucion_id` text NOT NULL,
	`laboratorio_id` text NOT NULL,
	`nombre` text NOT NULL,
	`token_hash` text NOT NULL,
	`prefijo` text NOT NULL,
	`creado_en` text DEFAULT (datetime('now')) NOT NULL,
	`ultimo_uso` text,
	`revocado_en` text,
	FOREIGN KEY (`institucion_id`) REFERENCES `instituciones`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`laboratorio_id`) REFERENCES `laboratorios`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `lab_tokens_token_hash_unique` ON `lab_tokens` (`token_hash`);--> statement-breakpoint
ALTER TABLE `equipos` ADD `identificador` text;--> statement-breakpoint
CREATE UNIQUE INDEX `equipos_identificador_por_lab` ON `equipos` (`laboratorio_id`,`identificador`);