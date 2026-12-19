import fs from "node:fs";
import path from "node:path";
import type Database from "better-sqlite3";

const DATA_DIR = path.resolve(process.cwd(), "data");

function readJson<T>(filename: string): T {
  const filePath = path.join(DATA_DIR, filename);

  return JSON.parse(
    fs.readFileSync(filePath, "utf-8")
  ) as T;
}

type Student = {
  student_id: string;
  name: string;
  grade: number;
  coach_id: string;
  parent_ids: string[];
  status: string;
  joined_on: string;
  phone: string;
};

type Parent = {
  parent_id: string;
  name: string;
  student_ids: string[];
  phone: string;
  email: string;
};

type Coach = {
  coach_id: string;
  name: string;
  email: string;
  student_ids: string[];
};

function validateRelationships(
  students: Student[],
  parents: Parent[],
  coaches: Coach[]
) {
  const studentMap = new Map(students.map(s => [s.student_id, s]));

  const parentMap = new Map(parents.map(p => [p.parent_id, p]));

  const coachMap = new Map(coaches.map(c => [c.coach_id, c]));

  for (const student of students) {
    for (const parentId of student.parent_ids) {
      const parent = parentMap.get(parentId);

      if (!parent || !parent.student_ids.includes(student.student_id)) {
        throw new Error(
          `Inconsistent parent relationship: ${student.student_id} - ${parentId}`
        );
      }
    }
  }

  for (const parent of parents) {
    for (const studentId of parent.student_ids) {
      const student = studentMap.get(studentId);

      if (!student || !student.parent_ids.includes(parent.parent_id)) {
        throw new Error(
          `Inconsistent student relationship: ${parent.parent_id} - ${studentId}`
        );
      }
    }
  }

  for (const student of students) {
    const coach = coachMap.get(student.coach_id);

    if (!coach || !coach.student_ids.includes(student.student_id)) {
      throw new Error(
        `Inconsistent coach assignment: ${student.student_id}`
      );
    }
  }

  for (const coach of coaches) {
    for (const studentId of coach.student_ids) {
      const student = studentMap.get(studentId);

      if (!student || student.coach_id !== coach.coach_id) {
        throw new Error(
          `Inconsistent coach relationship: ${coach.coach_id} - ${studentId}`
        );
      }
    }
  }
}

export function seedDatabase(db: Database.Database) {
  const students = readJson<Student[]>("students.json");
  const parents = readJson<Parent[]>("parents.json");
  const coaches = readJson<Coach[]>("coaches.json");

  const roadmaps = readJson<any[]>("roadmaps.json");
  const sessions = readJson<any[]>("sessions.json");
  const progressLogs = readJson<any[]>("progress_logs.json");
  const faqs = readJson<any[]>("faqs.json");
  const meta = readJson<any>("meta.json");

  validateRelationships(students, parents, coaches);

  const seed = db.transaction(() => {

    db.exec(`
      DELETE FROM milestones;
      DELETE FROM goals;
      DELETE FROM roadmaps;
      DELETE FROM sessions;
      DELETE FROM progress_logs;
      DELETE FROM parent_students;
      DELETE FROM students;
      DELETE FROM parents;
      DELETE FROM coaches;
      DELETE FROM faqs;
      DELETE FROM app_metadata;
    `);

    const insertCoach = db.prepare(`
      INSERT INTO coaches VALUES (?, ?, ?)
    `);

    for (const coach of coaches) {
      insertCoach.run(
        coach.coach_id,
        coach.name,
        coach.email
      );
    }

    const insertParent = db.prepare(`
      INSERT INTO parents VALUES (?, ?, ?, ?)
    `);

    for (const parent of parents) {
      insertParent.run(
        parent.parent_id,
        parent.name,
        parent.phone,
        parent.email
      );
    }

    const insertStudent = db.prepare(`
      INSERT INTO students VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    for (const student of students) {
      insertStudent.run(
        student.student_id,
        student.name,
        student.grade,
        student.coach_id,
        student.status,
        student.joined_on,
        student.phone
      );
    }

    const insertParentStudent = db.prepare(`
      INSERT INTO parent_students VALUES (?, ?)
    `);

    for (const student of students) {
      for (const parentId of student.parent_ids) {
        insertParentStudent.run(
          parentId,
          student.student_id
        );
      }
    }

    const insertRoadmap = db.prepare(`
      INSERT INTO roadmaps VALUES (?, ?)
    `);

    const insertGoal = db.prepare(`
      INSERT INTO goals VALUES (?, ?, ?)
    `);

    const insertMilestone = db.prepare(`
      INSERT INTO milestones VALUES (?, ?, ?, ?, ?)
    `);

    for (const roadmap of roadmaps) {
      insertRoadmap.run(
        roadmap.student_id,
        roadmap.updated_at
      );

      for (const goal of roadmap.goals) {
        insertGoal.run(
          goal.goal_id,
          roadmap.student_id,
          goal.title
        );

        for (const milestone of goal.milestones) {
          insertMilestone.run(
            milestone.milestone_id,
            goal.goal_id,
            milestone.title,
            milestone.status,
            milestone.due_date
          );
        }
      }
    }

    const insertSession = db.prepare(`
      INSERT INTO sessions (
        session_id,
        student_id,
        mentor_id,
        mentor_name,
        type,
        start,
        duration_min,
        status,
        internal_note,
        summary_for_family
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const session of sessions) {
      insertSession.run(
        session.session_id,
        session.student_id,
        session.mentor_id,
        session.mentor_name,
        session.type,
        session.start,
        session.duration_min,
        session.status,
        session.internal_note,
        session.summary_for_family
      );
    }

    const insertProgress = db.prepare(`
      INSERT INTO progress_logs VALUES (?, ?, ?, ?, ?)
    `);

    for (const log of progressLogs) {
      insertProgress.run(
        log.log_id,
        log.student_id,
        log.date,
        log.text,
        log.logged_by
      );
    }

    const insertFaq = db.prepare(`
      INSERT INTO faqs VALUES (?, ?, ?, ?, ?, ?)
    `);

    for (const faq of faqs) {
      insertFaq.run(
        faq.faq_id,
        faq.question,
        faq.answer,
        faq.category,
        faq.updated_at,
        faq.audience
      );
    }

    const insertMetadata = db.prepare(`
      INSERT INTO app_metadata VALUES (?, ?)
    `);

    insertMetadata.run("now", meta.now);
    insertMetadata.run("timezone", meta.timezone);
    insertMetadata.run("schema_version", "1");
    insertMetadata.run("seed_initialized", "true");
  });

  seed();
}
