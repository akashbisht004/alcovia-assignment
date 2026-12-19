import type Database from "better-sqlite3";
import {
  getAuthorizedStudent,
  type Caller,
} from "../middleware/authorize.js";
import { invalidRequest } from "../utils/errors.js";

interface ProgressFilters {
  from?: string;
  to?: string;
}

export function getProgress(
db: Database.Database, caller: Caller, studentId: string, filters: ProgressFilters = {}) {
  getAuthorizedStudent(db, caller, studentId);

  if (filters.from && filters.to && filters.from > filters.to) {
    throw invalidRequest("The start date must not be after the end date.");
  }

  let query = `
    SELECT log_id, student_id, date, text
    FROM progress_logs
    WHERE student_id = ?
  `;

  const params: string[] = [studentId];

  if (filters.from) {
    query += " AND date >= ?";
    params.push(filters.from);
  }

  if (filters.to) {
    query += " AND date <= ?";
    params.push(filters.to);
  }

  query += " ORDER BY date ASC, log_id ASC";

  const entries = db.prepare(query).all(...params);

  return { entries };
}
