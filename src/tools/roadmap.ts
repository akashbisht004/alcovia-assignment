import type Database from "better-sqlite3";
import {
  getAuthorizedStudent,
  type Caller,
} from "../middleware/authorize.js";
import { notFound } from "../utils/errors.js";

interface RoadmapRow {
  student_id: string;
  updated_at: string;
}

interface GoalRow {
  goal_id: string;
  title: string;
}

interface MilestoneRow {
  milestone_id: string;
  title: string;
  status: string;
  due_date: string;
}

export function getRoadmap(
  db: Database.Database,
  caller: Caller,
  studentId: string
) {

  getAuthorizedStudent(db, caller, studentId);

  const roadmap = db
    .prepare(
      `SELECT student_id, updated_at
       FROM roadmaps
       WHERE student_id = ?`
    )
    .get(studentId) as RoadmapRow | undefined;

  if (!roadmap) {
    throw notFound("Roadmap not found for this student.");
  }

  const goals = db
    .prepare(
      `SELECT goal_id, title
       FROM goals
       WHERE student_id = ?
       ORDER BY goal_id`
    )
    .all(studentId) as GoalRow[];

  const getMilestones = db.prepare(
    `SELECT milestone_id, title, status, due_date
     FROM milestones
     WHERE goal_id = ?
     ORDER BY milestone_id`
  );

  return {
    roadmap: {
      student_id: roadmap.student_id,
      updated_at: roadmap.updated_at,
      goals: goals.map((goal) => ({
        goal_id: goal.goal_id,
        title: goal.title,
        milestones: getMilestones.all(goal.goal_id) as MilestoneRow[],
      })),
    },
  };
}
