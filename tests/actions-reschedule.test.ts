import { describe, it, expect, beforeEach, afterEach } from "vitest";
import type Database from "better-sqlite3";
import { createTestDb } from "./helpers/test-db.js";
import { rescheduleSession } from "../src/tools/actions.js";
import { AppError } from "../src/utils/errors.js";
import fs from "node:fs";
import path from "node:path";

let db: Database.Database;
const logPath = path.resolve(process.cwd(), "actions_log.jsonl");
beforeEach(() => {
  db = createTestDb();
  if (fs.existsSync(logPath)) fs.unlinkSync(logPath);
});
afterEach(() => {
  db.close();
  if (fs.existsSync(logPath)) fs.unlinkSync(logPath);
});

describe("rescheduleSession", () => {
  beforeEach(() => {
    if (fs.existsSync(logPath)) fs.unlinkSync(logPath);
  });

  afterEach(() => {
    if (fs.existsSync(logPath)) fs.unlinkSync(logPath);
  });

  it("reschedules an authorized session", () => {
    const result = rescheduleSession(
      db,
      { caller_id: "P014", role: "parent" },
      "S005",
      "2026-12-28T17:30:00+05:30"
    ) as { session: { start: string } };

    expect(result.session).toBeDefined();
    expect(result.session.start).toBe(
      "2026-12-28T17:30:00+05:30"
    );
  });

  it("persists the updated time", () => {
    rescheduleSession(
      db,
      { caller_id: "P014", role: "parent" },
      "S005",
      "2026-12-28T17:30:00+05:30"
    );

    const result = db.prepare(`
      SELECT start FROM sessions WHERE session_id = 'S005'
    `).get() as { start: string };

    expect(result.start).toBe("2026-12-28T17:30:00+05:30");
  });

  it("writes an action log entry", () => {
    rescheduleSession(
      db,
      { caller_id: "P014", role: "parent" },
      "S005",
      "2026-12-28T17:30:00+05:30"
    );

    const lines = fs.readFileSync(logPath, "utf8")
      .trim().split("\n");

    const action = JSON.parse(lines[0]);

    expect(action.action).toBe("reschedule_session");
    expect(action.session_id).toBe("S005");
  });

  it("rejects unauthorized callers", () => {
    expect(() => rescheduleSession(
      db,
      { caller_id: "ST001", role: "teen" },
      "S005",
      "2026-12-28T17:30:00+05:30"
    )).toThrow(AppError);
  });

  it("rejects duplicate session IDs", () => {
    expect(() => rescheduleSession(
      db,
      { caller_id: "P006", role: "parent" },
      "S057",
      "2026-12-28T17:30:00+05:30"
    )).toThrow(AppError);
  });

  it("rejects past timestamps", () => {
    expect(() => rescheduleSession(
      db,
      { caller_id: "P014", role: "parent" },
      "S005",
      "2026-12-01T17:30:00+05:30"
    )).toThrow(AppError);
  });
});
