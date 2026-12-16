CREATE TABLE `equipos` (
	`id` text PRIMARY KEY NOT NULL,
	`institucion_id` text NOT NULL,
	`laboratorio_id` text NOT NULL,
	`numero` integer NOT NULL,
	`procesador` text NOT NULL,
	`placa_socket` text DEFAULT '' NOT NULL,
	`placa_marca` text DEFAULT '' NOT NULL,
	`placa_modelo` text DEFAULT '' NOT NULL,
	`placa_chipset` text DEFAULT '' NOT NULL,
	`ram_slots_total` integer NOT NULL,
	`ram_slots_ocupados` integer NOT NULL,
	`ram_tamano_gb` real NOT NULL,
	`ram_tipo` text NOT NULL,
	`ram_max_gb` real DEFAULT 0 NOT NULL,
	`graficos_tipo` text NOT NULL,
	`graficos_memoria_mb` integer DEFAULT 0 NOT NULL,
	`hdd_gb` real DEFAULT 0 NOT NULL,
	`ssd_gb` real DEFAULT 0 NOT NULL,
	`sistema_operativo` text NOT NULL,
	`teclado_marca` text DEFAULT '' NOT NULL,
	`teclado_codigo` text DEFAULT '' NOT NULL,
	`mouse_marca` text DEFAULT '' NOT NULL,
	`mouse_codigo` text DEFAULT '' NOT NULL,
	`monitor_marca` text DEFAULT '' NOT NULL,
	`monitor_codigo` text DEFAULT '' NOT NULL,
	`origen` text DEFAULT 'Manual' NOT NULL,
	`creado_en` text DEFAULT (datetime('now')) NOT NULL,
	`actualizado_en` text DEFAULT (datetime('now')) NOT NULL,
	FOREIGN KEY (`institucion_id`) REFERENCES `instituciones`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`laboratorio_id`) REFERENCES `laboratorios`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `equipos_numero_por_lab` ON `equipos` (`laboratorio_id`,`numero`);--> statement-breakpoint
CREATE TABLE `laboratorios` (
	`id` text PRIMARY KEY NOT NULL,
	`institucion_id` text NOT NULL,
	`nombre` text NOT NULL,
	`ubicacion` text DEFAULT '' NOT NULL,
	`encargado_id` text,
	`creado_en` text DEFAULT (datetime('now')) NOT NULL,
	FOREIGN KEY (`institucion_id`) REFERENCES `instituciones`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`encargado_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `laboratorios_nombre_unico` ON `laboratorios` (`institucion_id`,`nombre`);