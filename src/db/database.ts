import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";

import { schema } from "./schema.js";
import { seedDatabase } from "./seed.js";

const DB_PATH = path.resolve(
  process.cwd(),
  "data",
  "alcovia.sqlite"
);

const SCHEMA_VERSION = "1";

export function initializeDatabase(): Database.Database {
  fs.mkdirSync(path.dirname(DB_PATH), {
    recursive: true
  });

  const db = new Database(DB_PATH);

  try {
    db.pragma("foreign_keys = ON");
    db.pragma("journal_mode = WAL");
    db.pragma("busy_timeout = 5000");
    db.pragma("synchronous = NORMAL");

    db.exec(schema);

    const metadata = db.prepare(`
      SELECT value
      FROM app_metadata
      WHERE key = ?
    `);

    const initialized = metadata.get(
      "seed_initialized"
    ) as { value: string } | undefined;

    if (initialized?.value === "true") {
      const version = metadata.get(
        "schema_version"
      ) as { value: string } | undefined;

      if (version?.value !== SCHEMA_VERSION) {
        throw new Error(
          "Unsupported database schema version. Migration required."
        );
      }

      console.log("Using existing database.");
      return db;
    }

    const existingData = db.prepare(`
      SELECT
        (SELECT COUNT(*) FROM students) +
        (SELECT COUNT(*) FROM parents) +
        (SELECT COUNT(*) FROM coaches) +
        (SELECT COUNT(*) FROM sessions) AS total
    `).get() as { total: number };

    if (existingData.total > 0) {
      throw new Error(
        "Database contains data but is not initialized."
      );
    }

    console.log("Initializing database...");

    seedDatabase(db);

    console.log("Database initialized successfully.");

    return db;

  } catch (error) {
    db.close();
    throw error;
  }
}
