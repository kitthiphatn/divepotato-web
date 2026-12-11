import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  // No more deposits: bookings are paid in full, so old deposit states fold into "paid"
  await db.run(sql`UPDATE \`bookings\` SET \`status\` = 'paid' WHERE \`status\` = 'deposit_paid';`)
  await db.run(sql`UPDATE \`payments\` SET \`kind\` = 'full' WHERE \`kind\` IN ('deposit', 'balance');`)
  await db.run(sql`PRAGMA foreign_keys=OFF;`)
  await db.run(sql`CREATE TABLE \`__new_payments\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`booking_id\` integer,
  	\`order_id\` integer,
  	\`provider\` text DEFAULT 'slip' NOT NULL,
  	\`method\` text,
  	\`kind\` text DEFAULT 'full' NOT NULL,
  	\`amount\` numeric NOT NULL,
  	\`status\` text DEFAULT 'pending' NOT NULL,
  	\`ref\` text,
  	\`slip_id\` integer,
  	\`slip_ref\` text,
  	\`slip_check\` text,
  	\`reviewed_by_id\` integer,
  	\`reviewed_at\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`booking_id\`) REFERENCES \`bookings\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`order_id\`) REFERENCES \`orders\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`slip_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`reviewed_by_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`INSERT INTO \`__new_payments\`("id", "booking_id", "order_id", "provider", "method", "kind", "amount", "status", "ref", "slip_id", "slip_ref", "slip_check", "reviewed_by_id", "reviewed_at", "updated_at", "created_at") SELECT "id", "booking_id", "order_id", "provider", "method", "kind", "amount", "status", "ref", "slip_id", "slip_ref", "slip_check", "reviewed_by_id", "reviewed_at", "updated_at", "created_at" FROM \`payments\`;`)
  await db.run(sql`DROP TABLE \`payments\`;`)
  await db.run(sql`ALTER TABLE \`__new_payments\` RENAME TO \`payments\`;`)
  await db.run(sql`PRAGMA foreign_keys=ON;`)
  await db.run(sql`CREATE INDEX \`payments_booking_idx\` ON \`payments\` (\`booking_id\`);`)
  await db.run(sql`CREATE INDEX \`payments_order_idx\` ON \`payments\` (\`order_id\`);`)
  await db.run(sql`CREATE INDEX \`payments_status_idx\` ON \`payments\` (\`status\`);`)
  await db.run(sql`CREATE INDEX \`payments_slip_idx\` ON \`payments\` (\`slip_id\`);`)
  await db.run(sql`CREATE INDEX \`payments_slip_ref_idx\` ON \`payments\` (\`slip_ref\`);`)
  await db.run(sql`CREATE INDEX \`payments_reviewed_by_idx\` ON \`payments\` (\`reviewed_by_id\`);`)
  await db.run(sql`CREATE INDEX \`payments_updated_at_idx\` ON \`payments\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`payments_created_at_idx\` ON \`payments\` (\`created_at\`);`)
  await db.run(sql`ALTER TABLE \`bookings\` DROP COLUMN \`deposit\`;`)
  await db.run(sql`ALTER TABLE \`bookings\` DROP COLUMN \`balance\`;`)
  await db.run(sql`ALTER TABLE \`trips\` DROP COLUMN \`deposit_pct\`;`)
  await db.run(sql`ALTER TABLE \`_trips_v\` DROP COLUMN \`version_deposit_pct\`;`)
  await db.run(sql`ALTER TABLE \`booking_settings\` DROP COLUMN \`deposit_pct\`;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`PRAGMA foreign_keys=OFF;`)
  await db.run(sql`CREATE TABLE \`__new_payments\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`booking_id\` integer,
  	\`order_id\` integer,
  	\`provider\` text DEFAULT 'slip' NOT NULL,
  	\`method\` text,
  	\`kind\` text DEFAULT 'deposit' NOT NULL,
  	\`amount\` numeric NOT NULL,
  	\`status\` text DEFAULT 'pending' NOT NULL,
  	\`ref\` text,
  	\`slip_id\` integer,
  	\`slip_ref\` text,
  	\`slip_check\` text,
  	\`reviewed_by_id\` integer,
  	\`reviewed_at\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`booking_id\`) REFERENCES \`bookings\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`order_id\`) REFERENCES \`orders\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`slip_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`reviewed_by_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`INSERT INTO \`__new_payments\`("id", "booking_id", "order_id", "provider", "method", "kind", "amount", "status", "ref", "slip_id", "slip_ref", "slip_check", "reviewed_by_id", "reviewed_at", "updated_at", "created_at") SELECT "id", "booking_id", "order_id", "provider", "method", "kind", "amount", "status", "ref", "slip_id", "slip_ref", "slip_check", "reviewed_by_id", "reviewed_at", "updated_at", "created_at" FROM \`payments\`;`)
  await db.run(sql`DROP TABLE \`payments\`;`)
  await db.run(sql`ALTER TABLE \`__new_payments\` RENAME TO \`payments\`;`)
  await db.run(sql`PRAGMA foreign_keys=ON;`)
  await db.run(sql`CREATE INDEX \`payments_booking_idx\` ON \`payments\` (\`booking_id\`);`)
  await db.run(sql`CREATE INDEX \`payments_order_idx\` ON \`payments\` (\`order_id\`);`)
  await db.run(sql`CREATE INDEX \`payments_status_idx\` ON \`payments\` (\`status\`);`)
  await db.run(sql`CREATE INDEX \`payments_slip_idx\` ON \`payments\` (\`slip_id\`);`)
  await db.run(sql`CREATE INDEX \`payments_slip_ref_idx\` ON \`payments\` (\`slip_ref\`);`)
  await db.run(sql`CREATE INDEX \`payments_reviewed_by_idx\` ON \`payments\` (\`reviewed_by_id\`);`)
  await db.run(sql`CREATE INDEX \`payments_updated_at_idx\` ON \`payments\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`payments_created_at_idx\` ON \`payments\` (\`created_at\`);`)
  await db.run(sql`ALTER TABLE \`bookings\` ADD \`deposit\` numeric DEFAULT 0;`)
  await db.run(sql`ALTER TABLE \`bookings\` ADD \`balance\` numeric DEFAULT 0;`)
  await db.run(sql`ALTER TABLE \`trips\` ADD \`deposit_pct\` numeric;`)
  await db.run(sql`ALTER TABLE \`_trips_v\` ADD \`version_deposit_pct\` numeric;`)
  await db.run(sql`ALTER TABLE \`booking_settings\` ADD \`deposit_pct\` numeric DEFAULT 30 NOT NULL;`)
}
