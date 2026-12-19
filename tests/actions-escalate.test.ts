import { describe, it, expect, beforeEach, afterEach } from "vitest";
import type Database from "better-sqlite3";
import { createTestDb } from "./helpers/test-db.js";
import { escalateToCoach } from "../src/tools/actions.js";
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

describe("escalateToCoach", () => {
  it("creates an escalation for the assigned coach", () => {
    const result = escalateToCoach(
      db,
      { caller_id: "P009", role: "parent" },
      "ST009",
      "mentor_change",
      "Parent requested a mentor change."
    );

    expect(result.task.student_id).toBe("ST009");
    expect(result.task.coach_id).toBe("C02");
    expect(result.task.reason).toBe("mentor_change");
    expect(result.task.task_id).toBeTruthy();
  });

  it("records the escalation in the action log", () => {
    escalateToCoach(
      db,
      { caller_id: "P009", role: "parent" },
      "ST009",
      "mentor_change",
      "Parent requested a mentor change."
    );

    const lines = fs.readFileSync(
      "actions_log.jsonl",
      "utf8"
    ).trim().split("\n");

    const action = JSON.parse(lines[0]);

    expect(action.action).toBe("escalate_to_coach");
    expect(action.summary).toBe(
      "Parent requested a mentor change."
    );
  });

  it("rejects unauthorized access", () => {
    expect(() => escalateToCoach(
      db,
      { caller_id: "ST001", role: "teen" },
      "ST009",
      "mentor_change",
      "Request."
    )).toThrow(AppError);
  });

  it("rejects missing summary", () => {
    expect(() => escalateToCoach(
      db,
      { caller_id: "P009", role: "parent" },
      "ST009",
      "mentor_change",
      ""
    )).toThrow(AppError);
  });
});
