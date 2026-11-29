import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`bookings_rental_lines\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`item_id\` integer NOT NULL,
  	\`qty\` numeric DEFAULT 1,
  	\`size\` text,
  	\`line_total\` numeric,
  	FOREIGN KEY (\`item_id\`) REFERENCES \`rental_items\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`bookings\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`bookings_rental_lines_order_idx\` ON \`bookings_rental_lines\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`bookings_rental_lines_parent_id_idx\` ON \`bookings_rental_lines\` (\`_parent_id\`);`)
  await db.run(sql`CREATE INDEX \`bookings_rental_lines_item_idx\` ON \`bookings_rental_lines\` (\`item_id\`);`)
  await db.run(sql`CREATE TABLE \`waitlist\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`departure_id\` integer NOT NULL,
  	\`name\` text NOT NULL,
  	\`phone\` text NOT NULL,
  	\`line_id\` text,
  	\`email\` text,
  	\`pax\` numeric DEFAULT 1,
  	\`status\` text DEFAULT 'waiting',
  	\`locale\` text,
  	\`notified_at\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`departure_id\`) REFERENCES \`departures\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`waitlist_departure_idx\` ON \`waitlist\` (\`departure_id\`);`)
  await db.run(sql`CREATE INDEX \`waitlist_updated_at_idx\` ON \`waitlist\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`waitlist_created_at_idx\` ON \`waitlist\` (\`created_at\`);`)
  await db.run(sql`CREATE TABLE \`discount_codes\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`code\` text NOT NULL,
  	\`label\` text,
  	\`kind\` text DEFAULT 'percent' NOT NULL,
  	\`value\` numeric NOT NULL,
  	\`applies_to\` text DEFAULT 'all' NOT NULL,
  	\`min_spend\` numeric,
  	\`max_uses\` numeric,
  	\`starts_at\` text,
  	\`ends_at\` text,
  	\`active\` integer DEFAULT true,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
  );
  `)
  await db.run(sql`CREATE UNIQUE INDEX \`discount_codes_code_idx\` ON \`discount_codes\` (\`code\`);`)
  await db.run(sql`CREATE INDEX \`discount_codes_updated_at_idx\` ON \`discount_codes\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`discount_codes_created_at_idx\` ON \`discount_codes\` (\`created_at\`);`)
  await db.run(sql`CREATE TABLE \`reviews\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`name\` text NOT NULL,
  	\`rating\` numeric DEFAULT 5,
  	\`source\` text DEFAULT 'google',
  	\`published\` integer DEFAULT true,
  	\`order\` numeric DEFAULT 0,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
  );
  `)
  await db.run(sql`CREATE INDEX \`reviews_updated_at_idx\` ON \`reviews\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`reviews_created_at_idx\` ON \`reviews\` (\`created_at\`);`)
  await db.run(sql`CREATE TABLE \`reviews_locales\` (
  	\`text\` text NOT NULL,
  	\`about\` text,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`_locale\` text NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`reviews\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE UNIQUE INDEX \`reviews_locales_locale_parent_id_unique\` ON \`reviews_locales\` (\`_locale\`,\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`policies\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`updated_on\` text,
  	\`updated_at\` text,
  	\`created_at\` text
  );
  `)
  await db.run(sql`CREATE TABLE \`policies_locales\` (
  	\`privacy\` text,
  	\`terms\` text,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`_locale\` text NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`policies\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE UNIQUE INDEX \`policies_locales_locale_parent_id_unique\` ON \`policies_locales\` (\`_locale\`,\`_parent_id\`);`)
  await db.run(sql`ALTER TABLE \`bookings\` ADD \`rental_total\` numeric DEFAULT 0;`)
  await db.run(sql`ALTER TABLE \`bookings\` ADD \`discount\` numeric DEFAULT 0;`)
  await db.run(sql`ALTER TABLE \`bookings\` ADD \`discount_code\` text;`)
  await db.run(sql`ALTER TABLE \`bookings\` ADD \`guest_form_at\` text;`)
  await db.run(sql`ALTER TABLE \`bookings\` ADD \`reminder_sent_at\` text;`)
  await db.run(sql`CREATE INDEX \`bookings_discount_code_idx\` ON \`bookings\` (\`discount_code\`);`)
  await db.run(sql`ALTER TABLE \`orders\` ADD \`discount\` numeric DEFAULT 0;`)
  await db.run(sql`ALTER TABLE \`orders\` ADD \`discount_code\` text;`)
  await db.run(sql`CREATE INDEX \`orders_discount_code_idx\` ON \`orders\` (\`discount_code\`);`)
  await db.run(sql`ALTER TABLE \`rental_items\` ADD \`sizes\` text;`)
  await db.run(sql`ALTER TABLE \`rental_items\` ADD \`online\` integer DEFAULT true;`)
  await db.run(sql`ALTER TABLE \`payload_locked_documents_rels\` ADD \`waitlist_id\` integer REFERENCES waitlist(id);`)
  await db.run(sql`ALTER TABLE \`payload_locked_documents_rels\` ADD \`discount_codes_id\` integer REFERENCES discount_codes(id);`)
  await db.run(sql`ALTER TABLE \`payload_locked_documents_rels\` ADD \`reviews_id\` integer REFERENCES reviews(id);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_waitlist_id_idx\` ON \`payload_locked_documents_rels\` (\`waitlist_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_discount_codes_id_idx\` ON \`payload_locked_documents_rels\` (\`discount_codes_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_reviews_id_idx\` ON \`payload_locked_documents_rels\` (\`reviews_id\`);`)
  await db.run(sql`ALTER TABLE \`booking_settings\` ADD \`daily_summary\` integer DEFAULT true;`)
  await db.run(sql`ALTER TABLE \`booking_settings\` ADD \`daily_summary_hour\` numeric DEFAULT 18;`)
  await db.run(sql`ALTER TABLE \`booking_settings\` ADD \`reminder_days\` numeric DEFAULT 3;`)
  await db.run(sql`ALTER TABLE \`booking_settings\` ADD \`last_summary_day\` text;`)
  await db.run(sql`ALTER TABLE \`site_settings\` ADD \`meta_pixel_id\` text;`)
  await db.run(sql`ALTER TABLE \`site_settings\` ADD \`google_reviews_url\` text;`)
  await db.run(sql`ALTER TABLE \`site_settings\` ADD \`line_float\` integer DEFAULT true;`)
  await db.run(sql`ALTER TABLE \`home_sections\` ADD \`show_reviews\` integer DEFAULT true;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP TABLE \`bookings_rental_lines\`;`)
  await db.run(sql`DROP TABLE \`waitlist\`;`)
  await db.run(sql`DROP TABLE \`discount_codes\`;`)
  await db.run(sql`DROP TABLE \`reviews\`;`)
  await db.run(sql`DROP TABLE \`reviews_locales\`;`)
  await db.run(sql`DROP TABLE \`policies\`;`)
  await db.run(sql`DROP TABLE \`policies_locales\`;`)
  await db.run(sql`PRAGMA foreign_keys=OFF;`)
  await db.run(sql`CREATE TABLE \`__new_payload_locked_documents_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` integer NOT NULL,
  	\`path\` text NOT NULL,
  	\`bookings_id\` integer,
  	\`departures_id\` integer,
  	\`customers_id\` integer,
  	\`payments_id\` integer,
  	\`trips_id\` integer,
  	\`courses_id\` integer,
  	\`dive_sites_id\` integer,
  	\`products_id\` integer,
  	\`product_variants_id\` integer,
  	\`orders_id\` integer,
  	\`rental_items_id\` integer,
  	\`posts_id\` integer,
  	\`faqs_id\` integer,
  	\`media_id\` integer,
  	\`users_id\` integer,
  	\`audit_logs_id\` integer,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`payload_locked_documents\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`bookings_id\`) REFERENCES \`bookings\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`departures_id\`) REFERENCES \`departures\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`customers_id\`) REFERENCES \`customers\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`payments_id\`) REFERENCES \`payments\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`trips_id\`) REFERENCES \`trips\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`courses_id\`) REFERENCES \`courses\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`dive_sites_id\`) REFERENCES \`dive_sites\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`products_id\`) REFERENCES \`products\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`product_variants_id\`) REFERENCES \`product_variants\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`orders_id\`) REFERENCES \`orders\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`rental_items_id\`) REFERENCES \`rental_items\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`posts_id\`) REFERENCES \`posts\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`faqs_id\`) REFERENCES \`faqs\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`media_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`audit_logs_id\`) REFERENCES \`audit_logs\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`INSERT INTO \`__new_payload_locked_documents_rels\`("id", "order", "parent_id", "path", "bookings_id", "departures_id", "customers_id", "payments_id", "trips_id", "courses_id", "dive_sites_id", "products_id", "product_variants_id", "orders_id", "rental_items_id", "posts_id", "faqs_id", "media_id", "users_id", "audit_logs_id") SELECT "id", "order", "parent_id", "path", "bookings_id", "departures_id", "customers_id", "payments_id", "trips_id", "courses_id", "dive_sites_id", "products_id", "product_variants_id", "orders_id", "rental_items_id", "posts_id", "faqs_id", "media_id", "users_id", "audit_logs_id" FROM \`payload_locked_documents_rels\`;`)
  await db.run(sql`DROP TABLE \`payload_locked_documents_rels\`;`)
  await db.run(sql`ALTER TABLE \`__new_payload_locked_documents_rels\` RENAME TO \`payload_locked_documents_rels\`;`)
  await db.run(sql`PRAGMA foreign_keys=ON;`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_order_idx\` ON \`payload_locked_documents_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_parent_idx\` ON \`payload_locked_documents_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_path_idx\` ON \`payload_locked_documents_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_bookings_id_idx\` ON \`payload_locked_documents_rels\` (\`bookings_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_departures_id_idx\` ON \`payload_locked_documents_rels\` (\`departures_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_customers_id_idx\` ON \`payload_locked_documents_rels\` (\`customers_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_payments_id_idx\` ON \`payload_locked_documents_rels\` (\`payments_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_trips_id_idx\` ON \`payload_locked_documents_rels\` (\`trips_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_courses_id_idx\` ON \`payload_locked_documents_rels\` (\`courses_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_dive_sites_id_idx\` ON \`payload_locked_documents_rels\` (\`dive_sites_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_products_id_idx\` ON \`payload_locked_documents_rels\` (\`products_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_product_variants_id_idx\` ON \`payload_locked_documents_rels\` (\`product_variants_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_orders_id_idx\` ON \`payload_locked_documents_rels\` (\`orders_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_rental_items_id_idx\` ON \`payload_locked_documents_rels\` (\`rental_items_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_posts_id_idx\` ON \`payload_locked_documents_rels\` (\`posts_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_faqs_id_idx\` ON \`payload_locked_documents_rels\` (\`faqs_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_media_id_idx\` ON \`payload_locked_documents_rels\` (\`media_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_users_id_idx\` ON \`payload_locked_documents_rels\` (\`users_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_audit_logs_id_idx\` ON \`payload_locked_documents_rels\` (\`audit_logs_id\`);`)
  await db.run(sql`DROP INDEX \`bookings_discount_code_idx\`;`)
  await db.run(sql`ALTER TABLE \`bookings\` DROP COLUMN \`rental_total\`;`)
  await db.run(sql`ALTER TABLE \`bookings\` DROP COLUMN \`discount\`;`)
  await db.run(sql`ALTER TABLE \`bookings\` DROP COLUMN \`discount_code\`;`)
  await db.run(sql`ALTER TABLE \`bookings\` DROP COLUMN \`guest_form_at\`;`)
  await db.run(sql`ALTER TABLE \`bookings\` DROP COLUMN \`reminder_sent_at\`;`)
  await db.run(sql`DROP INDEX \`orders_discount_code_idx\`;`)
  await db.run(sql`ALTER TABLE \`orders\` DROP COLUMN \`discount\`;`)
  await db.run(sql`ALTER TABLE \`orders\` DROP COLUMN \`discount_code\`;`)
  await db.run(sql`ALTER TABLE \`rental_items\` DROP COLUMN \`sizes\`;`)
  await db.run(sql`ALTER TABLE \`rental_items\` DROP COLUMN \`online\`;`)
  await db.run(sql`ALTER TABLE \`booking_settings\` DROP COLUMN \`daily_summary\`;`)
  await db.run(sql`ALTER TABLE \`booking_settings\` DROP COLUMN \`daily_summary_hour\`;`)
  await db.run(sql`ALTER TABLE \`booking_settings\` DROP COLUMN \`reminder_days\`;`)
  await db.run(sql`ALTER TABLE \`booking_settings\` DROP COLUMN \`last_summary_day\`;`)
  await db.run(sql`ALTER TABLE \`site_settings\` DROP COLUMN \`meta_pixel_id\`;`)
  await db.run(sql`ALTER TABLE \`site_settings\` DROP COLUMN \`google_reviews_url\`;`)
  await db.run(sql`ALTER TABLE \`site_settings\` DROP COLUMN \`line_float\`;`)
  await db.run(sql`ALTER TABLE \`home_sections\` DROP COLUMN \`show_reviews\`;`)
}
