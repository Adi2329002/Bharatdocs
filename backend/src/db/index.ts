import { fileURLToPath } from "node:url";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";
import { env } from "../env.js";
import * as schema from "./schema.js";

export const pool = new pg.Pool({ connectionString: env.DATABASE_URL });
// Without a listener, a dropped idle connection would crash the process.
pool.on("error", (error) => console.error("Database connection error:", error.message));

export const db = drizzle(pool, { schema });

/** Creates or updates the tables. Safe to run on every start. */
export const runMigrations = () =>
  migrate(db, { migrationsFolder: fileURLToPath(new URL("../../drizzle", import.meta.url)) });
