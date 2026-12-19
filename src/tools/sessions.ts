import type Database from "better-sqlite3";
import {
  getAuthorizedStudent,
  type Caller,
} from "../middleware/authorize.js";
import { invalidRequest } from "../utils/errors.js";

interface SessionFilters {
  status?: string;
  from?: string;
  to?: string;
}

export function listSessions(
  db: Database.Database,
  caller: Caller,
  studentId: string,
  filters: SessionFilters = {}
) {
  getAuthorizedStudent(db, caller, studentId);

  const allowedStatuses = ["scheduled", "completed", "cancelled"];

  if (
    filters.status &&
    !allowedStatuses.includes(filters.status)
  ) {
    throw invalidRequest("Invalid session status.");
  }

  if (filters.from && filters.to && filters.from > filters.to) {
    throw invalidRequest("The start date must not be after the end date.");
  }

  let query = `
    SELECT
      session_id,
      student_id,
      type,
      mentor_name,
      start,
      duration_min,
      status,
      summary_for_family AS summary
    FROM sessions
    WHERE student_id = ?
  `;

  const params: (string | number)[] = [studentId];

  if (filters.status) {
    query += " AND status = ?";
    params.push(filters.status);
  }

  if (filters.from) {
    query += " AND start >= ?";
    params.push(filters.from);
  }

  if (filters.to) {
    query += " AND start <= ?";
    params.push(filters.to);
  }

  query += " ORDER BY start ASC, row_id ASC";

  const sessions = db.prepare(query).all(...params);

  return { sessions };
}
