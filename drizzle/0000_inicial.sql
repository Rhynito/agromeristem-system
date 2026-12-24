CREATE TABLE `archivos` (
	`id` int AUTO_INCREMENT NOT NULL,
	`original_name` varchar(255) NOT NULL,
	`stored_name` varchar(255) NOT NULL,
	`mime` varchar(120) NOT NULL,
	`size` int NOT NULL,
	`drive_file_id` varchar(120),
	`drive_link` varchar(500),
	`uploaded_by` int,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `archivos_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `asistencias` (
	`id` int AUTO_INCREMENT NOT NULL,
	`trabajador_id` int NOT NULL,
	`hacienda_id` int NOT NULL,
	`date` date NOT NULL,
	`labor_id` int NOT NULL,
	`pay_type` varchar(10) NOT NULL,
	`quantity` double NOT NULL,
	`rate` decimal(14,2) NOT NULL,
	`notes` varchar(255),
	CONSTRAINT `asistencias_id` PRIMARY KEY(`id`),
	CONSTRAINT `asis_trab_date_uq` UNIQUE(`trabajador_id`,`date`)
);
--> statement-breakpoint
CREATE TABLE `categorias` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(80) NOT NULL,
	`type` varchar(10) NOT NULL,
	`color` varchar(9) NOT NULL DEFAULT '#2e8b3e',
	CONSTRAINT `categorias_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `cliente_precios` (
	`id` int AUTO_INCREMENT NOT NULL,
	`cliente_id` int NOT NULL,
	`tipo_trabajo_id` int NOT NULL,
	`price` decimal(14,2) NOT NULL,
	CONSTRAINT `cliente_precios_id` PRIMARY KEY(`id`),
	CONSTRAINT `cp_uq` UNIQUE(`cliente_id`,`tipo_trabajo_id`)
);
--> statement-breakpoint
CREATE TABLE `clientes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(180) NOT NULL,
	`ruc` varchar(20),
	`phone` varchar(40),
	`email` varchar(160),
	`address` varchar(255),
	`notes` text,
	`active` boolean NOT NULL DEFAULT true,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `clientes_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `eventos` (
	`id` int AUTO_INCREMENT NOT NULL,
	`title` varchar(200) NOT NULL,
	`date` date NOT NULL,
	`time` varchar(5),
	`kind` varchar(20) NOT NULL DEFAULT 'otro',
	`description` text,
	`hacienda_id` int,
	`done` boolean NOT NULL DEFAULT false,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `eventos_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `facturas` (
	`id` int AUTO_INCREMENT NOT NULL,
	`clave_acceso` varchar(49) NOT NULL,
	`doc_type` varchar(30) NOT NULL DEFAULT 'Factura',
	`number` varchar(20),
	`issue_date` date NOT NULL,
	`issuer_ruc` varchar(20) NOT NULL,
	`issuer_name` varchar(255) NOT NULL,
	`subtotal` decimal(14,2) NOT NULL DEFAULT 0,
	`iva` decimal(14,2) NOT NULL DEFAULT 0,
	`total` decimal(14,2) NOT NULL,
	`direction` varchar(10) NOT NULL DEFAULT 'recibida',
	`proveedor_id` int,
	`cliente_id` int,
	`movimiento_id` int,
	`archivo_id` int,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `facturas_id` PRIMARY KEY(`id`),
	CONSTRAINT `fact_clave_uq` UNIQUE(`clave_acceso`)
);
--> statement-breakpoint
CREATE TABLE `haciendas` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(120) NOT NULL,
	`location` varchar(200),
	`hectares` double,
	`color` varchar(9) NOT NULL DEFAULT '#2e8b3e',
	`notes` text,
	`active` boolean NOT NULL DEFAULT true,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `haciendas_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `labores` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(120) NOT NULL,
	`color` varchar(9) NOT NULL DEFAULT '#2e8b3e',
	`pay_type` varchar(10) NOT NULL DEFAULT 'dia',
	`rate` decimal(14,2) NOT NULL DEFAULT 0,
	`default_qty` double NOT NULL DEFAULT 1,
	`active` boolean NOT NULL DEFAULT true,
	`sort_order` int NOT NULL DEFAULT 0,
	CONSTRAINT `labores_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `maquina_registros` (
	`id` int AUTO_INCREMENT NOT NULL,
	`maquina_id` int NOT NULL,
	`date` date NOT NULL,
	`hours` double NOT NULL DEFAULT 0,
	`tipo_trabajo_id` int,
	`cliente_id` int,
	`place` varchar(160),
	`fuel` decimal(14,2) NOT NULL DEFAULT 0,
	`food` decimal(14,2) NOT NULL DEFAULT 0,
	`extra` decimal(14,2) NOT NULL DEFAULT 0,
	`extra_detail` varchar(255),
	`notes` varchar(255),
	`archivo_id` int,
	CONSTRAINT `maquina_registros_id` PRIMARY KEY(`id`),
	CONSTRAINT `mreg_maq_date_uq` UNIQUE(`maquina_id`,`date`)
);
--> statement-breakpoint
CREATE TABLE `maquinas` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(120) NOT NULL,
	`kind` varchar(60) NOT NULL DEFAULT 'Excavadora',
	`ownership` varchar(10) NOT NULL DEFAULT 'propia',
	`proveedor_id` int,
	`brand_model` varchar(120),
	`serial` varchar(80),
	`hourly_cost` decimal(14,2),
	`operator` varchar(120),
	`color` varchar(9) NOT NULL DEFAULT '#d28e05',
	`notes` text,
	`active` boolean NOT NULL DEFAULT true,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `maquinas_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `movimientos` (
	`id` int AUTO_INCREMENT NOT NULL,
	`date` date NOT NULL,
	`type` varchar(10) NOT NULL,
	`amount` decimal(14,2) NOT NULL,
	`categoria_id` int,
	`description` varchar(255) NOT NULL,
	`cliente_id` int,
	`proveedor_id` int,
	`hacienda_id` int,
	`source` varchar(12) NOT NULL DEFAULT 'manual',
	`reference` varchar(120),
	`archivo_id` int,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `movimientos_id` PRIMARY KEY(`id`),
	CONSTRAINT `mov_ref_uq` UNIQUE(`reference`)
);
--> statement-breakpoint
CREATE TABLE `ordenes_trabajo` (
	`id` int AUTO_INCREMENT NOT NULL,
	`cliente_id` int NOT NULL,
	`tipo_trabajo_id` int NOT NULL,
	`maquina_id` int,
	`date` date NOT NULL,
	`due_date` date,
	`quantity` double NOT NULL DEFAULT 1,
	`unit_price` decimal(14,2) NOT NULL,
	`special_price` boolean NOT NULL DEFAULT false,
	`total` decimal(14,2) NOT NULL,
	`status` varchar(15) NOT NULL DEFAULT 'pendiente',
	`place` varchar(160),
	`notes` text,
	`movimiento_id` int,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `ordenes_trabajo_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `pagos_nomina` (
	`id` int AUTO_INCREMENT NOT NULL,
	`hacienda_id` int NOT NULL,
	`trabajador_id` int NOT NULL,
	`week_start` date NOT NULL,
	`base` decimal(14,2) NOT NULL DEFAULT 0,
	`extra` decimal(14,2) NOT NULL DEFAULT 0,
	`discount` decimal(14,2) NOT NULL DEFAULT 0,
	`total` decimal(14,2) NOT NULL DEFAULT 0,
	`paid` boolean NOT NULL DEFAULT false,
	`paid_at` date,
	`method` varchar(40),
	`notes` varchar(255),
	`archivo_id` int,
	`movimiento_id` int,
	CONSTRAINT `pagos_nomina_id` PRIMARY KEY(`id`),
	CONSTRAINT `pago_trab_week_uq` UNIQUE(`trabajador_id`,`week_start`)
);
--> statement-breakpoint
CREATE TABLE `plant_movimientos` (
	`id` int AUTO_INCREMENT NOT NULL,
	`hacienda_id` int NOT NULL,
	`date` date NOT NULL,
	`type` varchar(12) NOT NULL,
	`variety` varchar(120) NOT NULL,
	`lot` varchar(60),
	`quantity` int NOT NULL,
	`party` varchar(160),
	`description` text,
	`archivo_id` int,
	`created_by` int,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `plant_movimientos_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `proveedor_precios` (
	`id` int AUTO_INCREMENT NOT NULL,
	`proveedor_id` int NOT NULL,
	`tipo_trabajo_id` int NOT NULL,
	`price` decimal(14,2) NOT NULL,
	CONSTRAINT `proveedor_precios_id` PRIMARY KEY(`id`),
	CONSTRAINT `pp_uq` UNIQUE(`proveedor_id`,`tipo_trabajo_id`)
);
--> statement-breakpoint
CREATE TABLE `proveedores` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(180) NOT NULL,
	`ruc` varchar(20),
	`category` varchar(30) NOT NULL DEFAULT 'otros',
	`phone` varchar(40),
	`email` varchar(160),
	`address` varchar(255),
	`notes` text,
	`active` boolean NOT NULL DEFAULT true,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `proveedores_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `tipos_trabajo` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(120) NOT NULL,
	`unit` varchar(20) NOT NULL DEFAULT 'hora',
	`default_price` decimal(14,2) NOT NULL DEFAULT 0,
	`color` varchar(9) NOT NULL DEFAULT '#257de0',
	`active` boolean NOT NULL DEFAULT true,
	CONSTRAINT `tipos_trabajo_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `trabajadores` (
	`id` int AUTO_INCREMENT NOT NULL,
	`hacienda_id` int NOT NULL,
	`name` varchar(160) NOT NULL,
	`cedula` varchar(20),
	`phone` varchar(40),
	`default_labor_id` int,
	`custom_rate` decimal(14,2),
	`active` boolean NOT NULL DEFAULT true,
	`notes` text,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `trabajadores_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(120) NOT NULL,
	`email` varchar(190) NOT NULL,
	`password_hash` varchar(100) NOT NULL,
	`role` varchar(20) NOT NULL DEFAULT 'admin',
	`theme` varchar(10) NOT NULL DEFAULT 'light',
	`font_scale` varchar(12) NOT NULL DEFAULT 'normal',
	`active` boolean NOT NULL DEFAULT true,
	`last_login_at` datetime,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `users_id` PRIMARY KEY(`id`),
	CONSTRAINT `users_email_uq` UNIQUE(`email`)
);
--> statement-breakpoint
CREATE INDEX `asis_hac_date_idx` ON `asistencias` (`hacienda_id`,`date`);--> statement-breakpoint
CREATE INDEX `evt_date_idx` ON `eventos` (`date`);--> statement-breakpoint
CREATE INDEX `mov_date_idx` ON `movimientos` (`date`);--> statement-breakpoint
CREATE INDEX `plant_hac_date_idx` ON `plant_movimientos` (`hacienda_id`,`date`);--> statement-breakpoint
CREATE INDEX `prov_ruc_idx` ON `proveedores` (`ruc`);--> statement-breakpoint
CREATE INDEX `trab_hacienda_idx` ON `trabajadores` (`hacienda_id`);