ALTER TABLE `equipos` ADD `discos` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `equipos` ADD `modulos_ram` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `equipos` ADD `tarjetas_graficas` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `equipos` ADD `monitores` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
UPDATE `equipos` SET `discos` = CASE
  WHEN `hdd_gb` > 0 AND `ssd_gb` > 0 THEN json_array(json_object('tipo','HDD','marca','','modelo','','capacidadGb',`hdd_gb`), json_object('tipo','SSD','marca','','modelo','','capacidadGb',`ssd_gb`))
  WHEN `hdd_gb` > 0 THEN json_array(json_object('tipo','HDD','marca','','modelo','','capacidadGb',`hdd_gb`))
  WHEN `ssd_gb` > 0 THEN json_array(json_object('tipo','SSD','marca','','modelo','','capacidadGb',`ssd_gb`))
  ELSE '[]' END;--> statement-breakpoint
UPDATE `equipos` SET `tarjetas_graficas` = json_array(json_object('tipo',`graficos_tipo`,'marca','','modelo','','memoriaMb',`graficos_memoria_mb`));--> statement-breakpoint
UPDATE `equipos` SET `monitores` = json_array(json_object('marca',`monitor_marca`,'modelo',`monitor_codigo`,'serie','')) WHERE `monitor_marca` <> '' OR `monitor_codigo` <> '';
