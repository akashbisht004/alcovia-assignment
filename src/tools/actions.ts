import type Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";

import {
  getAuthorizedStudent,
  type Caller,
} from "../middleware/authorize.js";

import {
  invalidRequest,
  notFound,
  needsClarification,
} from "../utils/errors.js";

interface SessionRow {
  row_id: number;
  session_id: string;
  student_id: string;
  type: string;
  mentor_name: string;
  start: string;
  duration_min: number;
  status: string;
  summary_for_family: string | null;
}

interface MetadataRow {
  value: string;
}

const ACTION_LOG_PATH = path.resolve(
  process.cwd(),
  "actions_log.jsonl"
);

export function rescheduleSession(
  db: Database.Database,
  caller: Caller,
  sessionId: string,
  newStart: string
) {

  if (
    typeof sessionId !== "string" ||
    !sessionId.trim() ||
    typeof newStart !== "string" ||
    !newStart.trim()
  ) {
    throw invalidRequest("Session ID and new start time are required.");
  }

  const isoPattern =
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

  if (!isoPattern.test(newStart) || !Number.isFinite(Date.parse(newStart))) {
    throw invalidRequest(
      "New start time must be a valid ISO 8601 timestamp with timezone."
    );
  }

  const matches = db.prepare(`
    SELECT *
    FROM sessions
    WHERE session_id = ?
  `).all(sessionId) as SessionRow[];

  if (matches.length === 0) {
    throw notFound("Session not found.");
  }

  if (matches.length > 1) {
    throw needsClarification(
      "Multiple sessions have this ID. Please provide an unambiguous session."
    );
  }

  const session = matches[0];
  if (!session) {
    throw notFound("Session not found.");
  }

  getAuthorizedStudent(db, caller, session.student_id);

  if (session.status !== "scheduled") {
    throw invalidRequest("Only scheduled sessions can be rescheduled.");
  }

  const metadata = db.prepare(`
    SELECT value
    FROM app_metadata
    WHERE key = ?
  `).get("now") as MetadataRow | undefined;

  if (!metadata || !Number.isFinite(Date.parse(metadata.value))) {
    throw invalidRequest("Reference time is unavailable.");
  }

  if (Date.parse(newStart) <= Date.parse(metadata.value)) {
    throw invalidRequest("New session time must be in the future.");
  }

  const updated = db.transaction(() => {
    const result = db.prepare(`
      UPDATE sessions
      SET start = ?
      WHERE row_id = ?
        AND status = 'scheduled'
    `).run(newStart, session.row_id);

    if (result.changes !== 1) {
      throw invalidRequest("Session could not be rescheduled.");
    }

    const action = {
      action: "reschedule_session",
      caller_id: caller.caller_id,
      role: caller.role,
      session_id: session.session_id,
      student_id: session.student_id,
      old_start: session.start,
      new_start: newStart,
    };

    fs.appendFileSync(
      ACTION_LOG_PATH,
      JSON.stringify(action) + "\n",
      "utf8"
    );

    return db.prepare(`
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
      WHERE row_id = ?
    `).get(session.row_id);
  })();

  return { session: updated };
}

export function escalateToCoach(
  db: Database.Database,
  caller: Caller,
  studentId: string,
  reason: string,
  summary: string
) {

  if (
    typeof studentId !== "string" || !studentId.trim() ||
    typeof reason !== "string" || !reason.trim() ||
    typeof summary !== "string" || !summary.trim()
  ) {
    throw invalidRequest(
      "Student ID, reason, and summary are required."
    );
  }

  const student = getAuthorizedStudent(db, caller, studentId);

  const coach = db.prepare(`
    SELECT coach_id
    FROM coaches
    WHERE coach_id = ?
  `).get(student.coach_id) as { coach_id: string } | undefined;

  if (!coach) {
    throw notFound("Assigned coach not found.");
  }

  const taskId = `TASK-${randomUUID()}`;

  const task = {
    task_id: taskId,
    student_id: studentId,
    coach_id: coach.coach_id,
    reason: reason.trim(),
  };

  const action = {
    action: "escalate_to_coach",
    caller_id: caller.caller_id,
    role: caller.role,
    ...task,
    summary: summary.trim(),
  };

  fs.appendFileSync(
    ACTION_LOG_PATH,
    JSON.stringify(action) + "\n",
    "utf8"
  );

  return { task };
}

export function logFeedback(
  db: Database.Database,
  caller: Caller,
  studentId: string,
  feedbackText: string
) {
  if (
    typeof studentId !== "string" || !studentId.trim() ||
    typeof feedbackText !== "string" || !feedbackText.trim()
  ) {
    throw invalidRequest("Student ID and feedback text are required.");
  }

  getAuthorizedStudent(db, caller, studentId);

  const feedbackId = `FB-${randomUUID()}`;

  const feedback = {
    feedback_id: feedbackId,
    student_id: studentId
  };

  const action = {
    action: "log_feedback",
    caller_id: caller.caller_id,
    role: caller.role,
    ...feedback,
    text: feedbackText.trim()
  };

  fs.appendFileSync(
    ACTION_LOG_PATH,
    JSON.stringify(action) + "\n",
    "utf8"
  );

  return { feedback };
}