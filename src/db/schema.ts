
export const schema = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS app_metadata (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS coaches (
    coach_id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS parents (
    parent_id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    phone TEXT,
    email TEXT
);

CREATE TABLE IF NOT EXISTS students (
    student_id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    grade INTEGER NOT NULL,
    coach_id TEXT NOT NULL,
    status TEXT NOT NULL,
    joined_on TEXT NOT NULL,
    phone TEXT,

    FOREIGN KEY (coach_id)
        REFERENCES coaches(coach_id)
);

CREATE TABLE IF NOT EXISTS parent_students (
    parent_id TEXT NOT NULL,
    student_id TEXT NOT NULL,

    PRIMARY KEY (parent_id, student_id),

    FOREIGN KEY (parent_id)
        REFERENCES parents(parent_id),

    FOREIGN KEY (student_id)
        REFERENCES students(student_id)
);

CREATE TABLE IF NOT EXISTS roadmaps (
    student_id TEXT PRIMARY KEY,
    updated_at TEXT NOT NULL,

    FOREIGN KEY (student_id)
        REFERENCES students(student_id)
);

CREATE TABLE IF NOT EXISTS goals (
    goal_id TEXT PRIMARY KEY,
    student_id TEXT NOT NULL,
    title TEXT NOT NULL,

    FOREIGN KEY (student_id)
        REFERENCES roadmaps(student_id)
        ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS milestones (
    milestone_id TEXT PRIMARY KEY,
    goal_id TEXT NOT NULL,
    title TEXT NOT NULL,
    status TEXT NOT NULL,
    due_date TEXT NOT NULL,

    FOREIGN KEY (goal_id)
        REFERENCES goals(goal_id)
        ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS sessions (
    row_id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT NOT NULL,
    student_id TEXT NOT NULL,
    mentor_id TEXT NOT NULL,
    mentor_name TEXT NOT NULL,
    type TEXT NOT NULL,
    start TEXT NOT NULL,
    duration_min INTEGER NOT NULL,
    status TEXT NOT NULL,
    internal_note TEXT,
    summary_for_family TEXT,

    FOREIGN KEY (student_id)
        REFERENCES students(student_id)
);

CREATE TABLE IF NOT EXISTS progress_logs (
    log_id TEXT PRIMARY KEY,
    student_id TEXT NOT NULL,
    date TEXT NOT NULL,
    text TEXT NOT NULL,
    logged_by TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS faqs (
    faq_id TEXT PRIMARY KEY,
    question TEXT NOT NULL,
    answer TEXT NOT NULL,
    category TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    audience TEXT NOT NULL
);

-- Indexes for frequently used lookups

CREATE INDEX IF NOT EXISTS idx_students_coach
ON students(coach_id);

CREATE INDEX IF NOT EXISTS idx_parent_students_student
ON parent_students(student_id);

CREATE INDEX IF NOT EXISTS idx_sessions_student
ON sessions(student_id);

CREATE INDEX IF NOT EXISTS idx_sessions_external_id
ON sessions(session_id);

CREATE INDEX IF NOT EXISTS idx_progress_student_date
ON progress_logs(student_id, date);

CREATE INDEX IF NOT EXISTS idx_faqs_audience
ON faqs(audience);
`;
