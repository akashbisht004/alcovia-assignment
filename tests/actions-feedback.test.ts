import { describe, it, expect, beforeEach, afterEach, afterAll } from "vitest";
import type Database from "better-sqlite3";
import { createTestDb } from "./helpers/test-db.js";
import { logFeedback } from "../src/tools/actions.js";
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

describe("logFeedback", () => {
  beforeEach(() => {
    if (fs.existsSync(logPath)) {
      fs.unlinkSync(logPath);
    }
  });

  afterAll(() => {
    if (fs.existsSync(logPath)) {
      fs.unlinkSync(logPath);
    }
  });

  it("logs feedback from an authorized teen", () => {
    const result = logFeedback(
      db,
      { caller_id: "ST010", role: "teen" },
      "ST010",
      "I enjoyed today's session."
    );

    expect(result.feedback.student_id).toBe("ST010");
    expect(result.feedback.feedback_id).toBeTruthy();
  });

  it("allows a parent to submit feedback for their child", () => {
    const result = logFeedback(
      db,
      { caller_id: "P009", role: "parent" },
      "ST009",
      "Please provide more regular progress updates."
    );

    expect(result.feedback.student_id).toBe("ST009");
  });

  it("rejects feedback for an unauthorized student", () => {
    expect(() =>
      logFeedback(
        db,
        { caller_id: "ST001", role: "teen" },
        "ST002",
        "Some feedback"
      )
    ).toThrow();
  });

  it("rejects empty feedback text", () => {
    expect(() =>
      logFeedback(
        db,
        { caller_id: "ST010", role: "teen" },
        "ST010",
        "   "
      )
    ).toThrow();
  });

  it("persists feedback in actions_log.jsonl", () => {
    logFeedback(
      db,
      { caller_id: "ST010", role: "teen" },
      "ST010",
      "The session was helpful."
    );

    const lines = fs.readFileSync(logPath, "utf8")
      .trim()
      .split("\n");

    const loggedAction = JSON.parse(lines[0]);

    expect(loggedAction.action).toBe("log_feedback");
    expect(loggedAction.caller_id).toBe("ST010");
    expect(loggedAction.role).toBe("teen");
    expect(loggedAction.student_id).toBe("ST010");
    expect(loggedAction.text).toBe("The session was helpful.");
    expect(loggedAction.feedback_id).toBeTruthy();
  });

  it("generates unique feedback IDs", () => {
    const first = logFeedback(
      db,
      { caller_id: "ST010", role: "teen" },
      "ST010",
      "First feedback"
    );

    const second = logFeedback(
      db,
      { caller_id: "ST010", role: "teen" },
      "ST010",
      "Second feedback"
    );

    expect(first.feedback.feedback_id)
      .not.toBe(second.feedback.feedback_id);
  });
});
