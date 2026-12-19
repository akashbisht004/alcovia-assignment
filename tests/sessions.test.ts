import { describe, it, expect, beforeEach, afterEach } from "vitest";
import type Database from "better-sqlite3";
import { createTestDb } from "./helpers/test-db.js";
import { listSessions } from "../src/tools/sessions.js";

let db: Database.Database;
beforeEach(() => { db = createTestDb(); });
afterEach(() => { db.close(); });

describe("listSessions", () => {
  it("returns sessions for an authorized student", () => {
    const result = listSessions(db, {
      caller_id: "ST001",
      role: "teen",
    }, "ST001");

    expect(result.sessions.length).toBeGreaterThan(0);
    expect(result.sessions.every(
      (s: any) => s.student_id === "ST001"
    )).toBe(true);
  });

  it("filters by status", () => {
    const result = listSessions(db, {
      caller_id: "ST001",
      role: "teen",
    }, "ST001", { status: "scheduled" });

    expect(result.sessions.every(
      (s: any) => s.status === "scheduled"
    )).toBe(true);
  });

  it("does not expose internal notes", () => {
    const result = listSessions(db, {
      caller_id: "ST001",
      role: "teen",
    }, "ST001");

    for (const session of result.sessions) {
      expect(session).not.toHaveProperty("internal_note");
    }
  });

  it("rejects unauthorized access", () => {
    expect(() => listSessions(db, {
      caller_id: "ST001",
      role: "teen",
    }, "ST002")).toThrow();
  });

  it("rejects invalid status", () => {
    expect(() => listSessions(db, {
      caller_id: "ST001",
      role: "teen",
    }, "ST001", { status: "unknown" })).toThrow();
  });
});
