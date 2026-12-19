import { describe, it, expect, beforeEach, afterEach } from "vitest";
import type Database from "better-sqlite3";
import { createTestDb } from "./helpers/test-db.js";
import { getProgress } from "../src/tools/progress.js";

let db: Database.Database;
beforeEach(() => { db = createTestDb(); });
afterEach(() => { db.close(); });

describe("getProgress", () => {
  it("returns progress for an authorized student", () => {
    const result = getProgress(db, {
      caller_id: "ST001",
      role: "teen",
    }, "ST001");

    expect(result.entries.length).toBeGreaterThan(0);
    expect(result.entries.every(
      (entry: any) => entry.student_id === "ST001"
    )).toBe(true);
  });

  it("does not expose logged_by", () => {
    const result = getProgress(db, {
      caller_id: "ST001",
      role: "teen",
    }, "ST001");

    for (const entry of result.entries) {
      expect(entry).not.toHaveProperty("logged_by");
    }
  });

  it("supports date filtering", () => {
    const result = getProgress(db, {
      caller_id: "P001",
      role: "parent",
    }, "ST001", {
      from: "2026-12-01",
      to: "2026-12-31",
    });

    expect(result.entries.every(
      (entry: any) =>
        entry.date >= "2026-12-01" &&
        entry.date <= "2026-12-31"
    )).toBe(true);
  });

  it("rejects unauthorized access", () => {
    expect(() => getProgress(db, {
      caller_id: "ST001",
      role: "teen",
    }, "ST002")).toThrow();
  });
});
