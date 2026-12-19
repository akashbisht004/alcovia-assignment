# Alcovia Take-Home: The Tools Behind the Assistant

## Tech Stack

- **Runtime:** Node.js
- **Language:** TypeScript
- **Framework:** Express
- **Database:** SQLite (`better-sqlite3`)
- **Testing:** Vitest

## Setup and Running

```bash
npm install
npm run dev
```

Run the test suite:

```bash
npm test
```

Build the project:

```bash
npm run build
```

Start the service:

```bash
npm start
```

The service runs on the configured port (default: `3000`).

## API

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/tools` | Returns available tools and their schemas |
| POST | `/tools/:toolName` | Executes a tool |
| POST | `/reset` | Restores the original dataset and clears the action log |

Tool requests contain the caller identity, role, and tool arguments. Responses follow a consistent structure:

**Success**
```json
{
  "ok": true,
  "data": {}
}
```

**Error**
```json
{
  "ok": false,
  "error": {
    "code": "forbidden",
    "message": "Access denied."
  }
}
```

Supported error categories include `forbidden`, `not_found`, `invalid_request`, and `needs_clarification`.

## Available Tools

**Read tools**
- `list_students`
- `get_roadmap`
- `list_sessions`
- `get_progress`
- `search_faqs`

**Write tools**
- `reschedule_session`
- `escalate_to_coach`
- `log_feedback`

## Architecture and Design Decisions

### 1. SQLite instead of loading JSON on every request

The supplied JSON files are used as the initial source dataset and imported into SQLite.

Reasons for choosing SQLite:
- Persistent state across server restarts.
- Transactions for consistent database mutations.
- Built-in locking and write concurrency handling.
- Simple deployment without requiring a separate database server.

The database is initialized from the JSON files on first startup. Subsequent startups reuse the existing database rather than reimporting the data.

The `/reset` endpoint restores the original dataset using a database transaction and clears `actions_log.jsonl`.

### 2. Authorization and privacy

Authorization is enforced in the service layer rather than relying on the model or tool descriptions.

- **Teen:** Can access their own records.
- **Parent:** Can access records of their linked students.
- **Coach:** Can access records of students assigned to them.

A caller's role and identity are validated, and the relationship between the caller and requested student is checked before accessing student-specific information or performing actions.

Additional privacy decisions:
- Internal session notes are not exposed through family-facing responses.
- Internal-only FAQs are visible only to coaches.
- Database-only fields are not unnecessarily exposed in tool responses.
- Knowing a student ID alone does not grant access to their records.

### 3. Date and time handling

`meta.json` provides the authoritative reference time and timezone.

The service does not use the machine's system clock to determine whether a session is in the future.

Rescheduling requires a valid ISO 8601 timestamp containing a timezone. The requested time is checked against the reference time before the action is performed.

### 4. Write operations and audit logging

Successful write actions are recorded in `actions_log.jsonl`, with one JSON object per line.

Each record includes the action type, caller information, and relevant action details.

- **Reschedule:** Updates the session and records the previous and new start times. The database update and log append are performed within the same SQLite transaction.
- **Escalation:** Creates a task for the student's assigned coach and records the escalation.
- **Feedback:** Records feedback associated with the authorized student.

The JSONL file is append-only during normal operation. Failed actions do not intentionally produce successful-action audit entries.

The application assumes a single server process. Synchronous file appends serialize log writes within that process. Multiple application processes sharing the same log file would require additional coordination.

## FAQ Search System

FAQ search uses a lightweight token-based relevance-ranking approach rather than semantic search or an external AI service.

### Search process

1. Validate the caller and search query.
2. Filter FAQs by audience before searching:
   - Teens and parents: `all`
   - Coaches: `all` and `internal`
3. Normalize the query to lowercase and tokenize it.
4. Remove common stopwords such as `how`, `what`, `the`, and `is`.
5. Remove duplicate query terms.
6. Calculate relevance scores for each FAQ.

### Ranking strategy

| Match | Score |
|---|---:|
| Query term in question | +4 |
| Query term in category | +2 |
| Query term in answer | +1 |
| Exact normalized question phrase | +5 bonus |

Question matches receive the highest weight because they are generally the strongest indicator of relevance.

### Relevance filtering

To avoid returning unrelated FAQs:

- At least one meaningful query term must match the question or answer.
- Category matches can contribute to relevance coverage but cannot qualify an FAQ by themselves.
- At least two distinct query terms must match when the query contains two or more meaningful terms.
- At least 50% of meaningful query terms must match.

Results are sorted by relevance score, with the most recently updated FAQ used as a tie-breaker.

If no sufficiently relevant FAQ is found, the service returns an empty results array rather than guessing an answer.

**Known limitation:** This is keyword-based matching. It does not understand semantic equivalence or synonyms, so differently worded questions may not match even when their meanings are similar. The conservative relevance threshold prioritizes avoiding unrelated answers over maximizing recall.

## Assumptions and Trade-offs

1. The supplied dataset is the authoritative initial dataset. Changes made through the service are persisted in SQLite until reset.
2. `meta.json` is the source of truth for the application's reference time.
3. A caller must be authenticated through the supplied caller identity and have a valid role and relationship to the requested student. The service enforces authorization using the provided caller information; it does not implement an external authentication provider.
4. If a session ID matches multiple records, the service requests clarification rather than selecting an arbitrary session.
5. Only scheduled sessions can be rescheduled.
6. Escalations are directed to the student's assigned coach.
7. Internal-only information is restricted to authorized coaches.
8. The application is designed to run as a single Node.js process. Multi-process deployment would require additional coordination for shared filesystem logging.
9. FAQ search intentionally favors precision over recall and returns no results when relevance is insufficient.

## Testing

The test suite contains 69 tests across 9 test files.

Coverage includes:

- Caller validation and role-based authorization.
- Cross-student access restrictions.
- Student, roadmap, session, and progress retrieval.
- Session filtering and response privacy.
- FAQ relevance ranking, audience filtering, and invalid queries.
- Rescheduling validation and persistence.
- Escalation and feedback actions.
- Action-log contents and unique identifiers.
- Database initialization and reset behavior.

Tests are run with Vitest using a single worker to avoid parallel test files interfering with the shared `actions_log.jsonl` file. This is a test-isolation choice and does not disable request handling or concurrency mechanisms in the application.

```bash
npm test
```

