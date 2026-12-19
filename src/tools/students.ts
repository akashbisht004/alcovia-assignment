import type Database from "better-sqlite3";
import {
  listAuthorizedStudents,
  type Caller,
} from "../middleware/authorize.js";

export function listStudents(db: Database.Database, caller: Caller) {
  const students = listAuthorizedStudents(db, caller);

  return {
    students: students.map((student) => ({
      student_id: student.student_id,
      name: student.name,
      grade: student.grade,
      coach_id: student.coach_id,
      status: student.status,
    })),
  };
}
