import { describe, it, expect, beforeEach, afterEach } from "vitest";
import type Database from "better-sqlite3";
import { createTestDb } from "./helpers/test-db.js";
import { getRoadmap } from "../src/tools/roadmap.js";
import { AppError } from "../src/utils/errors.js";

let db: Database.Database;
beforeEach(() => { db = createTestDb(); });
afterEach(() => { db.close(); });

describe("getRoadmap", () => {
  it("returns roadmap for an authorized student", () => {
    const result = getRoadmap(db, {
      caller_id: "ST001",
      role: "teen",
    }, "ST001");

    expect(result.roadmap.student_id).toBe("ST001");
    expect(result.roadmap.goals.length).toBeGreaterThan(0);
    expect(result.roadmap.goals[0].milestones).toBeDefined();
  });

  it("allows a parent to access their child's roadmap", () => {
    const result = getRoadmap(db, {
      caller_id: "P001",
      role: "parent",
    }, "ST001");

    expect(result.roadmap.student_id).toBe("ST001");
  });

  it("rejects access to another student's roadmap", () => {
    expect(() =>
      getRoadmap(db, {
        caller_id: "ST001",
        role: "teen",
      }, "ST002")
    ).toThrow(AppError);
  });

  it("returns not_found when a student has no roadmap", () => {
    try {
      getRoadmap(db, {
        caller_id: "ST015",
        role: "teen",
      }, "ST015");

      throw new Error("Expected getRoadmap to fail");
    } catch (error) {
      expect(error).toBeInstanceOf(AppError);
      expect((error as AppError).code).toBe("not_found");
    }
  });
});
