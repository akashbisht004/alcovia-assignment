import { describe, it, expect, beforeEach, afterEach } from "vitest";
import type Database from "better-sqlite3";
import { createTestDb } from "./helpers/test-db.js";
import {
  validateCaller,
  getAuthorizedStudent,
  listAuthorizedStudents,
} from "../src/middleware/authorize.js";
import { AppError } from "../src/utils/errors.js";

let db: Database.Database;
beforeEach(() => { db = createTestDb(); });
afterEach(() => { db.close(); });

describe("Caller validation", () => {
  it("accepts a valid parent", () => {
    expect(() =>
      validateCaller(db, {
        caller_id: "P001",
        role: "parent"
      })
    ).not.toThrow();
  });

  it("rejects an unknown caller", () => {
    expect(() =>
      validateCaller(db, {
        caller_id: "P999",
        role: "parent"
      })
    ).toThrow(AppError);
  });

  it("rejects role impersonation", () => {
    expect(() =>
      validateCaller(db, {
        caller_id: "P001",
        role: "teen"
      })
    ).toThrow(AppError);
  });
});

describe("Student authorization", () => {
  it("allows a teen to access their own record", () => {
    const student = getAuthorizedStudent(
      db,
      { caller_id: "ST001", role: "teen" },
      "ST001"
    );

    expect(student.student_id).toBe("ST001");
  });

  it("prevents a teen from accessing another student", () => {
    expect(() =>
      getAuthorizedStudent(
        db,
        { caller_id: "ST001", role: "teen" },
        "ST002"
      )
    ).toThrow(AppError);
  });

  it("allows a parent to access their linked student", () => {
    expect(() =>
      getAuthorizedStudent(
        db,
        { caller_id: "P004", role: "parent" },
        "ST005"
      )
    ).not.toThrow();
  });

  it("allows a parent to access multiple linked students", () => {
    const students = listAuthorizedStudents(db, {
      caller_id: "P004",
      role: "parent"
    });

    expect(students.map(s => s.student_id)).toEqual([
      "ST005",
      "ST006"
    ]);
  });

  it("prevents a parent from accessing an unrelated student", () => {
    expect(() =>
      getAuthorizedStudent(
        db,
        { caller_id: "P001", role: "parent" },
        "ST002"
      )
    ).toThrow(AppError);
  });

  it("allows a coach to access assigned students", () => {
    expect(() =>
      getAuthorizedStudent(
        db,
        { caller_id: "C01", role: "coach" },
        "ST001"
      )
    ).not.toThrow();
  });

  it("prevents a coach from accessing another coach's student", () => {
    expect(() =>
      getAuthorizedStudent(
        db,
        { caller_id: "C01", role: "coach" },
        "ST003"
      )
    ).toThrow(AppError);
  });

  it("allows both parents of the same student", () => {
    for (const parentId of ["P006", "P007"]) {
      expect(() =>
        getAuthorizedStudent(
          db,
          { caller_id: parentId, role: "parent" },
          "ST008"
        )
      ).not.toThrow();
    }
  });
});
