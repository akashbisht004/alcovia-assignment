import type Database from "better-sqlite3";
import type { Caller } from "../middleware/authorize.js";

import { listStudents } from "./students.js";
import { getRoadmap } from "./roadmap.js";
import { listSessions } from "./sessions.js";
import { getProgress } from "./progress.js";
import { searchFaqs } from "./faqs.js";
import {
  rescheduleSession,
  escalateToCoach,
  logFeedback,
} from "./actions.js";

export const toolDefinitions = [
  {
    name: "list_students",
    description: "List students accessible to the caller. Optionally filter by name.",
    input_schema: {
      type: "object",
      properties: {
        name: { type: "string", description: "Optional student name filter." },
      },
    },
  },
  {
    name: "get_roadmap",
    description: "Retrieve the roadmap and milestones for an authorized student.",
    input_schema: {
      type: "object",
      properties: {
        student_id: { type: "string" },
      },
      required: ["student_id"],
    },
  },
  {
    name: "list_sessions",
    description: "List sessions for an authorized student. Filter by upcoming or past.",
    input_schema: {
      type: "object",
      properties: {
        student_id: { type: "string" },
        status: { type: "string", enum: ["upcoming", "past"] },
      },
      required: ["student_id"],
    },
  },
  {
    name: "get_progress",
    description: "Retrieve progress entries for an authorized student, optionally within a date range.",
    input_schema: {
      type: "object",
      properties: {
        student_id: { type: "string" },
        from: { type: "string" },
        to: { type: "string" },
      },
      required: ["student_id"],
    },
  },
  {
    name: "search_faqs",
    description: "Search FAQs visible to the caller. Internal FAQs are restricted to coaches.",
    input_schema: {
      type: "object",
      properties: {
        query: { type: "string" },
      },
      required: ["query"],
    },
  },
  {
    name: "reschedule_session",
    description: "Reschedule an authorized student's scheduled session to a future date and time.",
    input_schema: {
      type: "object",
      properties: {
        session_id: { type: "string" },
        new_datetime: { type: "string", description: "ISO 8601 datetime with timezone." },
      },
      required: ["session_id", "new_datetime"],
    },
  },
  {
    name: "escalate_to_coach",
    description: "Create an escalation for the student's assigned coach.",
    input_schema: {
      type: "object",
      properties: {
        student_id: { type: "string" },
        reason: { type: "string" },
        summary: { type: "string" },
      },
      required: ["student_id", "reason", "summary"],
    },
  },
  {
    name: "log_feedback",
    description: "Record feedback submitted by an authorized caller about a student.",
    input_schema: {
      type: "object",
      properties: {
        student_id: { type: "string" },
        text: { type: "string" },
      },
      required: ["student_id", "text"],
    },
  },
];

export function executeTool(
  db: Database.Database,
  toolName: string,
  caller: Caller,
  args: Record<string, unknown>
): unknown | undefined {
  switch (toolName) {
    case "list_students":
      return listStudents(db, caller);

    case "get_roadmap":
      return getRoadmap(db, caller, args.student_id as string);

    case "list_sessions":
      return listSessions(
        db,
        caller,
        args.student_id as string,
        args.status === undefined
          ? undefined
          : { status: args.status as "upcoming" | "past" }
      );

    case "get_progress":
      return getProgress(
        db,
        caller,
        args.student_id as string,
        {
          ...(args.from === undefined ? {} : { from: args.from as string }),
          ...(args.to === undefined ? {} : { to: args.to as string }),
        }
      );

    case "search_faqs":
      return searchFaqs(db, caller, args.query as string);

    case "reschedule_session":
      return rescheduleSession(
        db,
        caller,
        args.session_id as string,
        args.new_datetime as string
      );

    case "escalate_to_coach":
      return escalateToCoach(
        db,
        caller,
        args.student_id as string,
        args.reason as string,
        args.summary as string
      );

    case "log_feedback":
      return logFeedback(
        db,
        caller,
        args.student_id as string,
        args.text as string
      );

    default:
      return undefined;
  }
}