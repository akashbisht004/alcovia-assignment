import type Database from "better-sqlite3";
import { forbidden, invalidRequest } from "../utils/errors.js";

export type Role = "teen" | "parent" | "coach";

export interface Caller {
    caller_id: string;
    role: Role;
}

export interface Student {
    student_id: string;
    name: string;
    grade: number;
    coach_id: string;
    status: string;
}

const VALID_ROLES: Role[] = ["teen", "parent", "coach"];

export function validateCaller(
    db: Database.Database,
    caller: Caller
): void {
    if (
        !caller.caller_id ||
        !VALID_ROLES.includes(caller.role)
    ) {
        throw invalidRequest("Invalid caller identity or role.");
    }

    const tables = {
        teen: "students",
        parent: "parents",
        coach: "coaches"
    } as const;

    const idColumns = {
        teen: "student_id",
        parent: "parent_id",
        coach: "coach_id"
    } as const;

    const table = tables[caller.role];
    const idColumn = idColumns[caller.role];

    const user = db.prepare(`
    SELECT 1
    FROM ${table}
    WHERE ${idColumn} = ?
  `).get(caller.caller_id);

    if (!user) {
        throw forbidden("Caller identity could not be verified.");
    }
}

export function getAuthorizedStudent(
    db: Database.Database,
    caller: Caller,
    studentId: string
): Student {
    validateCaller(db, caller);

    if (!studentId || typeof studentId !== "string") {
        throw invalidRequest("A valid student_id is required.");
    }

    let query: string;

    switch (caller.role) {
        case "teen":
            query = `
        SELECT student_id, name, grade, coach_id, status
        FROM students
        WHERE student_id = ?
        AND student_id = ?
      `;
            break;

        case "parent":
            query = `
        SELECT s.student_id, s.name, s.grade, s.coach_id, s.status
        FROM students s
        INNER JOIN parent_students ps
          ON ps.student_id = s.student_id
        WHERE s.student_id = ?
        AND ps.parent_id = ?
      `;
            break;

        case "coach":
            query = `
        SELECT student_id, name, grade, coach_id, status
        FROM students
        WHERE student_id = ?
        AND coach_id = ?
      `;
            break;
    }

    const student = db.prepare(query).get(
        studentId,
        caller.caller_id
    ) as Student | undefined;

    if (!student) {
        throw forbidden("You are not authorized to access this student.");
    }

    return student;
}

export function listAuthorizedStudents(
    db: Database.Database,
    caller: Caller
): Student[] {
    validateCaller(db, caller);

    let query: string;

    switch (caller.role) {
        case "teen":
            query = `
        SELECT student_id, name, grade, coach_id, status
        FROM students
        WHERE student_id = ?
      `;
            break;

        case "parent":
            query = `
        SELECT s.student_id, s.name, s.grade, s.coach_id, s.status
        FROM students s
        INNER JOIN parent_students ps
          ON ps.student_id = s.student_id
        WHERE ps.parent_id = ?
        ORDER BY s.student_id
      `;
            break;

        case "coach":
            query = `
        SELECT student_id, name, grade, coach_id, status
        FROM students
        WHERE coach_id = ?
        ORDER BY student_id
      `;
            break;
    }

    return db.prepare(query).all(
        caller.caller_id
    ) as Student[];
}
