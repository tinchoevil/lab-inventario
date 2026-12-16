ALTER TABLE `equipos` ADD `equipo_marca` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `equipos` ADD `equipo_modelo` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `equipos` ADD `equipo_serie` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `equipos` ADD `tipo_equipo` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `equipos` ADD `codigo_inventario` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `equipos` ADD `estado_equipo` text DEFAULT 'Operativo' NOT NULL;--> statement-breakpoint
ALTER TABLE `equipos` ADD `ubicacion` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `equipos` ADD `observaciones` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `equipos` ADD `teclado_idioma` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `equipos` ADD `teclado_conexion` text DEFAULT '' NOT NULL;