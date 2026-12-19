import Database from "better-sqlite3";
import { schema } from "../../src/db/schema.js";
import { seedDatabase } from "../../src/db/seed.js";

export function createTestDb(): Database.Database {
  const db = new Database(":memory:");
  db.pragma("foreign_keys = ON");
  db.exec(schema);
  seedDatabase(db);
  return db;
}
