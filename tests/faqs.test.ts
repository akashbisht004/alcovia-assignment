import { describe, it, expect, beforeEach, afterEach } from "vitest";
import type Database from "better-sqlite3";
import { createTestDb } from "./helpers/test-db.js";
import { searchFaqs } from "../src/tools/faqs.js";

let db: Database.Database;

const teen = {
  caller_id: "ST004",
  role: "teen" as const,
};

function insertFaq(
  faq_id: string,
  question: string,
  answer: string,
  category = "General",
  audience = "all",
  updated_at = "2026-02-11"
) {
  db.prepare(`
    INSERT INTO faqs (
      faq_id, question, answer, category, audience, updated_at
    )
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    faq_id,
    question,
    answer,
    category,
    audience,
    updated_at
  );
}

beforeEach(() => {
  db = createTestDb();
});

afterEach(() => {
  db.close();
});

describe("searchFaqs", () => {
  // --------------------------------------------------
  // 1. Basic relevance
  // --------------------------------------------------

  it("returns relevant FAQs", () => {
    const result = searchFaqs(
      db,
      teen,
      "mentor session duration"
    );

    expect(result.results.length).toBeGreaterThan(0);
    expect(result.results[0].faq_id).toBe("F004");
  });

  it("returns an empty array when no FAQ is relevant", () => {
    const result = searchFaqs(
      db,
      teen,
      "quantum spacecraft manufacturing"
    );

    expect(result.results).toEqual([]);
  });

  it("does not return an FAQ based only on a category match", () => {
    insertFaq(
      "TEST_CATEGORY",
      "How do I contact my mentor?",
      "Contact your assigned mentor through the platform.",
      "quantum spacecraft"
    );

    const result = searchFaqs(
      db,
      teen,
      "quantum spacecraft"
    );

    expect(
      result.results.some((faq) => faq.faq_id === "TEST_CATEGORY")
    ).toBe(false);
  });

  it("does not return an unrelated FAQ for a single common-word match", () => {
    insertFaq(
      "TEST_COMMON",
      "How do I contact my mentor?",
      "Use the platform to contact your mentor.",
      "General"
    );

    const result = searchFaqs(
      db,
      teen,
      "spacecraft"
    );

    expect(
      result.results.some((faq) => faq.faq_id === "TEST_COMMON")
    ).toBe(false);
  });

  // --------------------------------------------------
  // 2. Ranking priority
  // --------------------------------------------------

  it("ranks question matches above answer-only matches", () => {
    insertFaq(
      "TEST_QUESTION",
      "How does the quartz lantern schedule work?",
      "Check your dashboard for details."
    );

    insertFaq(
      "TEST_ANSWER",
      "How does the system work?",
      "The quartz lantern schedule is available on your dashboard."
    );

    const result = searchFaqs(
      db,
      teen,
      "quartz lantern schedule"
    );

    const questionIndex = result.results.findIndex(
      (faq) => faq.faq_id === "TEST_QUESTION"
    );

    const answerIndex = result.results.findIndex(
      (faq) => faq.faq_id === "TEST_ANSWER"
    );

    expect(questionIndex).toBeGreaterThanOrEqual(0);
    expect(answerIndex).toBeGreaterThanOrEqual(0);
    expect(questionIndex).toBeLessThan(answerIndex);
  });

  it("ranks an exact question phrase highly", () => {
    insertFaq(
      "TEST_EXACT",
      "How does the quartz lantern schedule work?",
      "The schedule is available on your dashboard."
    );

    insertFaq(
      "TEST_PARTIAL",
      "How does the system work?",
      "The quartz lantern schedule is available on your dashboard."
    );

    const result = searchFaqs(
      db,
      teen,
      "quartz lantern schedule"
    );

    expect(result.results[0].faq_id).toBe("TEST_EXACT");
  });

  it("uses category matches to improve ranking when the FAQ is otherwise relevant", () => {
    insertFaq(
      "TEST_CATEGORY_RANK",
      "How do I contact my assigned mentor?",
      "Use the platform messaging feature.",
      "mentor communication"
    );

    const result = searchFaqs(
      db,
      teen,
      "mentor communication"
    );

    expect(
      result.results.some(
        (faq) => faq.faq_id === "TEST_CATEGORY_RANK"
      )
    ).toBe(true);
  });

  it("uses updated_at as a tie-breaker for equal scores", () => {
    insertFaq(
      "TEST_OLD",
      "What is the quartz lantern?",
      "A special program feature.",
      "General",
      "all",
      "2026-01-01"
    );

    insertFaq(
      "TEST_NEW",
      "What is the quartz lantern?",
      "A special program feature.",
      "General",
      "all",
      "2026-03-01"
    );

    const result = searchFaqs(
      db,
      teen,
      "quartz lantern"
    );

    const oldIndex = result.results.findIndex(
      (faq) => faq.faq_id === "TEST_OLD"
    );

    const newIndex = result.results.findIndex(
      (faq) => faq.faq_id === "TEST_NEW"
    );

    expect(newIndex).toBeGreaterThanOrEqual(0);
    expect(oldIndex).toBeGreaterThanOrEqual(0);
    expect(newIndex).toBeLessThan(oldIndex);
  });

  // --------------------------------------------------
  // 3. Query normalization
  // --------------------------------------------------

  it("handles uppercase and lowercase queries", () => {
    const lower = searchFaqs(
      db,
      teen,
      "mentor session duration"
    );

    const upper = searchFaqs(
      db,
      teen,
      "MENTOR SESSION DURATION"
    );

    expect(upper.results[0].faq_id).toBe(
      lower.results[0].faq_id
    );
  });

  it("handles punctuation in the query", () => {
    const result = searchFaqs(
      db,
      teen,
      "mentor, session! duration?"
    );

    expect(result.results.length).toBeGreaterThan(0);
    expect(result.results[0].faq_id).toBe("F004");
  });

  it("handles extra whitespace between words", () => {
    const normal = searchFaqs(
      db,
      teen,
      "mentor session duration"
    );

    const spaced = searchFaqs(
      db,
      teen,
      "   mentor    session     duration   "
    );

    expect(spaced.results[0].faq_id).toBe(
      normal.results[0].faq_id
    );
  });

  it("does not give duplicate query words extra ranking weight", () => {
    const normal = searchFaqs(
      db,
      teen,
      "mentor session duration"
    );

    const repeated = searchFaqs(
      db,
      teen,
      "mentor mentor mentor session duration"
    );

    expect(repeated.results[0].faq_id).toBe(
      normal.results[0].faq_id
    );
  });

  it("ignores stop words when calculating relevance", () => {
    const normal = searchFaqs(
      db,
      teen,
      "mentor session duration"
    );

    const withStopWords = searchFaqs(
      db,
      teen,
      "how long is a mentor session duration"
    );

    expect(withStopWords.results[0].faq_id).toBe(
      normal.results[0].faq_id
    );
  });

  it("returns no results when the query contains only stop words", () => {
    const result = searchFaqs(
      db,
      teen,
      "how is the a of"
    );

    expect(result.results).toEqual([]);
  });

  it("returns no results for punctuation-only queries", () => {
    const result = searchFaqs(
      db,
      teen,
      "!!! ??? ..."
    );

    expect(result.results).toEqual([]);
  });

  // --------------------------------------------------
  // 4. Privacy and audience filtering
  // --------------------------------------------------

  it("does not expose internal FAQs to teens", () => {
    const result = searchFaqs(
      db,
      {
        caller_id: "ST001",
        role: "teen",
      },
      "internal"
    );

    expect(
      result.results.some(
        (faq) => ["F020", "F021"].includes(faq.faq_id)
      )
    ).toBe(false);
  });

  it("does not expose internal FAQs even when they are an exact match", () => {
    insertFaq(
      "TEST_INTERNAL",
      "What is the nebula access procedure?",
      "Internal-only information.",
      "Internal",
      "internal"
    );

    const result = searchFaqs(
      db,
      teen,
      "nebula access procedure"
    );

    expect(
      result.results.some(
        (faq) => faq.faq_id === "TEST_INTERNAL"
      )
    ).toBe(false);
  });

  it("still returns public FAQs when the query also matches internal FAQs", () => {
    insertFaq(
      "TEST_PUBLIC",
      "What is the nebula access procedure?",
      "Ask your assigned coach for access.",
      "General",
      "all"
    );

    insertFaq(
      "TEST_INTERNAL",
      "What is the nebula access procedure?",
      "Internal-only information.",
      "Internal",
      "internal"
    );

    const result = searchFaqs(
      db,
      teen,
      "nebula access procedure"
    );

    expect(
      result.results.some(
        (faq) => faq.faq_id === "TEST_PUBLIC"
      )
    ).toBe(true);

    expect(
      result.results.some(
        (faq) => faq.faq_id === "TEST_INTERNAL"
      )
    ).toBe(false);
  });

  // --------------------------------------------------
  // 5. Input validation and caller validation
  // --------------------------------------------------

  it("rejects an empty query", () => {
    expect(() =>
      searchFaqs(db, teen, "")
    ).toThrow();
  });

  it("rejects a whitespace-only query", () => {
    expect(() =>
      searchFaqs(db, teen, "   ")
    ).toThrow();
  });

  it("rejects an unknown caller", () => {
    expect(() =>
      searchFaqs(
        db,
        {
          caller_id: "UNKNOWN",
          role: "teen",
        },
        "session"
      )
    ).toThrow();
  });

  it("rejects a caller with an invalid role", () => {
    expect(() =>
      searchFaqs(
        db,
        {
          caller_id: "ST004",
          role: "admin",
        } as never,
        "session"
      )
    ).toThrow();
  });

  it("rejects a non-string query at runtime", () => {
    expect(() =>
      searchFaqs(
        db,
        teen,
        123 as unknown as string
      )
    ).toThrow();
  });

  // --------------------------------------------------
  // 6. Result shape and data integrity
  // --------------------------------------------------

  it("returns results in the expected shape", () => {
    const result = searchFaqs(
      db,
      teen,
      "mentor session duration"
    );

    expect(result).toHaveProperty("results");
    expect(Array.isArray(result.results)).toBe(true);

    for (const faq of result.results) {
      expect(faq).toHaveProperty("faq_id");
      expect(faq).toHaveProperty("question");
      expect(faq).toHaveProperty("answer");
      expect(faq).toHaveProperty("category");
      expect(faq).toHaveProperty("updated_at");
    }
  });

  it("does not return duplicate FAQs", () => {
    const result = searchFaqs(
      db,
      teen,
      "mentor session duration"
    );

    const ids = result.results.map((faq) => faq.faq_id);

    expect(new Set(ids).size).toBe(ids.length);
  });

  it("does not modify FAQ records while searching", () => {
    const before = db.prepare(`
      SELECT COUNT(*) AS count FROM faqs
    `).get() as { count: number };

    searchFaqs(db, teen, "mentor session duration");

    const after = db.prepare(`
      SELECT COUNT(*) AS count FROM faqs
    `).get() as { count: number };

    expect(after.count).toBe(before.count);
  });
});
