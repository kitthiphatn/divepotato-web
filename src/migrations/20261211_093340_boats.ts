import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`boats_facilities\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`_locale\` text NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`text\` text NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`boats\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`boats_facilities_order_idx\` ON \`boats_facilities\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`boats_facilities_parent_id_idx\` ON \`boats_facilities\` (\`_parent_id\`);`)
  await db.run(sql`CREATE INDEX \`boats_facilities_locale_idx\` ON \`boats_facilities\` (\`_locale\`);`)
  await db.run(sql`CREATE TABLE \`boats\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`slug\` text NOT NULL,
  	\`type\` text DEFAULT 'boat' NOT NULL,
  	\`published\` integer DEFAULT true,
  	\`sort_order\` numeric DEFAULT 0,
  	\`length\` text,
  	\`cabins\` numeric,
  	\`guests\` numeric,
  	\`cabin_plan_id\` integer,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`cabin_plan_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE UNIQUE INDEX \`boats_slug_idx\` ON \`boats\` (\`slug\`);`)
  await db.run(sql`CREATE INDEX \`boats_cabin_plan_idx\` ON \`boats\` (\`cabin_plan_id\`);`)
  await db.run(sql`CREATE INDEX \`boats_updated_at_idx\` ON \`boats\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`boats_created_at_idx\` ON \`boats\` (\`created_at\`);`)
  await db.run(sql`CREATE TABLE \`boats_locales\` (
  	\`name\` text NOT NULL,
  	\`location\` text,
  	\`summary\` text,
  	\`description\` text,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`_locale\` text NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`boats\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE UNIQUE INDEX \`boats_locales_locale_parent_id_unique\` ON \`boats_locales\` (\`_locale\`,\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`boats_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` integer NOT NULL,
  	\`path\` text NOT NULL,
  	\`media_id\` integer,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`boats\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`media_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`boats_rels_order_idx\` ON \`boats_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`boats_rels_parent_idx\` ON \`boats_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`boats_rels_path_idx\` ON \`boats_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`boats_rels_media_id_idx\` ON \`boats_rels\` (\`media_id\`);`)
  await db.run(sql`ALTER TABLE \`departures\` ADD \`boat_id\` integer REFERENCES boats(id);`)
  await db.run(sql`CREATE INDEX \`departures_boat_idx\` ON \`departures\` (\`boat_id\`);`)
  // Data: every boat name typed on a departure becomes a boat record, and the departure points
  // at it. Names are kept as typed (same name in TH and EN); the shop can fill in details later.
  const named = (await db.all(
    sql`SELECT DISTINCT trim(\`boat\`) AS \`name\` FROM \`departures\` WHERE trim(coalesce(\`boat\`, '')) <> '' ORDER BY 1;`,
  )) as { name: string }[]
  const used = new Set<string>()
  let order = 0
  for (const { name } of named) {
    const base =
      name
        .toLowerCase()
        .normalize('NFKD')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'boat'
    let slug = base
    for (let n = 2; used.has(slug); n++) slug = `${base}-${n}`
    used.add(slug)
    order += 1
    const [row] = (await db.all(
      sql`INSERT INTO \`boats\` (\`slug\`, \`type\`, \`published\`, \`sort_order\`) VALUES (${slug}, 'boat', 1, ${order}) RETURNING \`id\`;`,
    )) as { id: number }[]
    for (const locale of ['th', 'en'])
      await db.run(
        sql`INSERT INTO \`boats_locales\` (\`name\`, \`_locale\`, \`_parent_id\`) VALUES (${name}, ${locale}, ${row.id});`,
      )
    await db.run(sql`UPDATE \`departures\` SET \`boat_id\` = ${row.id} WHERE trim(\`boat\`) = ${name};`)
  }
  await db.run(sql`ALTER TABLE \`departures\` DROP COLUMN \`boat\`;`)
  await db.run(sql`ALTER TABLE \`payload_locked_documents_rels\` ADD \`boats_id\` integer REFERENCES boats(id);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_boats_id_idx\` ON \`payload_locked_documents_rels\` (\`boats_id\`);`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  // Keep the boat names: read them before the boats tables go, write them back afterwards
  const names = (await db.all(
    sql`SELECT d.\`id\` AS \`id\`, l.\`name\` AS \`name\` FROM \`departures\` d JOIN \`boats_locales\` l ON l.\`_parent_id\` = d.\`boat_id\` AND l.\`_locale\` = 'th';`,
  )) as { id: number; name: string }[]
  await db.run(sql`PRAGMA foreign_keys=OFF;`)
  await db.run(sql`DROP TABLE \`boats_facilities\`;`)
  await db.run(sql`DROP TABLE \`boats\`;`)
  await db.run(sql`DROP TABLE \`boats_locales\`;`)
  await db.run(sql`DROP TABLE \`boats_rels\`;`)
  await db.run(sql`CREATE TABLE \`__new_departures\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`title\` text,
  	\`kind\` text DEFAULT 'trip' NOT NULL,
  	\`trip_id\` integer,
  	\`course_id\` integer,
  	\`start_date\` text NOT NULL,
  	\`end_date\` text,
  	\`capacity\` numeric DEFAULT 12 NOT NULL,
  	\`seats_held\` numeric DEFAULT 0,
  	\`seats_booked\` numeric DEFAULT 0,
  	\`boat\` text,
  	\`status\` text DEFAULT 'open' NOT NULL,
  	\`notes\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`trip_id\`) REFERENCES \`trips\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`course_id\`) REFERENCES \`courses\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`INSERT INTO \`__new_departures\`("id", "title", "kind", "trip_id", "course_id", "start_date", "end_date", "capacity", "seats_held", "seats_booked", "boat", "status", "notes", "updated_at", "created_at") SELECT "id", "title", "kind", "trip_id", "course_id", "start_date", "end_date", "capacity", "seats_held", "seats_booked", NULL, "status", "notes", "updated_at", "created_at" FROM \`departures\`;`)
  await db.run(sql`DROP TABLE \`departures\`;`)
  await db.run(sql`ALTER TABLE \`__new_departures\` RENAME TO \`departures\`;`)
  await db.run(sql`PRAGMA foreign_keys=ON;`)
  await db.run(sql`CREATE INDEX \`departures_trip_idx\` ON \`departures\` (\`trip_id\`);`)
  await db.run(sql`CREATE INDEX \`departures_course_idx\` ON \`departures\` (\`course_id\`);`)
  await db.run(sql`CREATE INDEX \`departures_start_date_idx\` ON \`departures\` (\`start_date\`);`)
  await db.run(sql`CREATE INDEX \`departures_updated_at_idx\` ON \`departures\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`departures_created_at_idx\` ON \`departures\` (\`created_at\`);`)
  for (const { id, name } of names)
    await db.run(sql`UPDATE \`departures\` SET \`boat\` = ${name} WHERE \`id\` = ${id};`)
  await db.run(sql`CREATE TABLE \`__new_payload_locked_documents_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` integer NOT NULL,
  	\`path\` text NOT NULL,
  	\`bookings_id\` integer,
  	\`waitlist_id\` integer,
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
  	\`discount_codes_id\` integer,
  	\`posts_id\` integer,
  	\`faqs_id\` integer,
  	\`reviews_id\` integer,
  	\`media_id\` integer,
  	\`users_id\` integer,
  	\`audit_logs_id\` integer,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`payload_locked_documents\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`bookings_id\`) REFERENCES \`bookings\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`waitlist_id\`) REFERENCES \`waitlist\`(\`id\`) ON UPDATE no action ON DELETE cascade,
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
  	FOREIGN KEY (\`discount_codes_id\`) REFERENCES \`discount_codes\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`posts_id\`) REFERENCES \`posts\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`faqs_id\`) REFERENCES \`faqs\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`reviews_id\`) REFERENCES \`reviews\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`media_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`audit_logs_id\`) REFERENCES \`audit_logs\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`INSERT INTO \`__new_payload_locked_documents_rels\`("id", "order", "parent_id", "path", "bookings_id", "waitlist_id", "departures_id", "customers_id", "payments_id", "trips_id", "courses_id", "dive_sites_id", "products_id", "product_variants_id", "orders_id", "rental_items_id", "discount_codes_id", "posts_id", "faqs_id", "reviews_id", "media_id", "users_id", "audit_logs_id") SELECT "id", "order", "parent_id", "path", "bookings_id", "waitlist_id", "departures_id", "customers_id", "payments_id", "trips_id", "courses_id", "dive_sites_id", "products_id", "product_variants_id", "orders_id", "rental_items_id", "discount_codes_id", "posts_id", "faqs_id", "reviews_id", "media_id", "users_id", "audit_logs_id" FROM \`payload_locked_documents_rels\`;`)
  await db.run(sql`DROP TABLE \`payload_locked_documents_rels\`;`)
  await db.run(sql`ALTER TABLE \`__new_payload_locked_documents_rels\` RENAME TO \`payload_locked_documents_rels\`;`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_order_idx\` ON \`payload_locked_documents_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_parent_idx\` ON \`payload_locked_documents_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_path_idx\` ON \`payload_locked_documents_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_bookings_id_idx\` ON \`payload_locked_documents_rels\` (\`bookings_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_waitlist_id_idx\` ON \`payload_locked_documents_rels\` (\`waitlist_id\`);`)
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
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_discount_codes_id_idx\` ON \`payload_locked_documents_rels\` (\`discount_codes_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_posts_id_idx\` ON \`payload_locked_documents_rels\` (\`posts_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_faqs_id_idx\` ON \`payload_locked_documents_rels\` (\`faqs_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_reviews_id_idx\` ON \`payload_locked_documents_rels\` (\`reviews_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_media_id_idx\` ON \`payload_locked_documents_rels\` (\`media_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_users_id_idx\` ON \`payload_locked_documents_rels\` (\`users_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_audit_logs_id_idx\` ON \`payload_locked_documents_rels\` (\`audit_logs_id\`);`)
}
