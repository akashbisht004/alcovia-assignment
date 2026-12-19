import { describe, it, expect, beforeEach, afterEach } from "vitest";
import type Database from "better-sqlite3";
import { createTestDb } from "./helpers/test-db.js";
import { listStudents } from "../src/tools/students.js";

let db: Database.Database;
beforeEach(() => { db = createTestDb(); });
afterEach(() => { db.close(); });

describe("listStudents", () => {
  it("returns only the parent's children", () => {
    const result = listStudents(db, {
      caller_id: "P004",
      role: "parent",
    });

    expect(result.students.map(s => s.student_id))
      .toEqual(["ST005", "ST006"]);
  });

  it("returns only the teen's own record", () => {
    const result = listStudents(db, {
      caller_id: "ST001",
      role: "teen",
    });

    expect(result.students.map(s => s.student_id))
      .toEqual(["ST001"]);
  });

  it("returns only the coach's assigned students", () => {
    const result = listStudents(db, {
      caller_id: "C01",
      role: "coach",
    });

    expect(result.students.length).toBe(5);
    expect(result.students.every(s => s.coach_id === "C01"))
      .toBe(true);
  });
});
