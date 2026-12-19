import type Database from "better-sqlite3";
import { validateCaller, type Caller } from "../middleware/authorize.js";
import { invalidRequest } from "../utils/errors.js";

interface FAQ {
  faq_id: string;
  question: string;
  answer: string;
  category: string;
  updated_at: string;
}

const STOP_WORDS = new Set([
  "how", "what", "when", "where", "why", "who",
  "is", "are", "was", "were", "the", "a", "an",
  "of", "to", "in", "on", "for", "and", "or",
  "do", "does", "can", "could", "i", "my", "me",
  "it", "this", "that", "you", "your"
]);

function tokenize(value: string): string[] {
  return value.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
}

export function searchFaqs(
  db: Database.Database,
  caller: Caller,
  searchQuery: string
) {
  validateCaller(db, caller);

  if (typeof searchQuery !== "string" || !searchQuery.trim()) {
    throw invalidRequest("Search query is required.");
  }

  const audience = caller.role === "coach" ? "internal" : "all";

  const faqs = db.prepare(`
    SELECT faq_id, question, answer, category, updated_at
    FROM faqs
    WHERE audience = 'all'
       OR (? = 'internal' AND audience = 'internal')
  `).all(audience) as FAQ[];

  const queryTokens = tokenize(searchQuery);

  const queryTerms = [...new Set(
    queryTokens.filter(word => !STOP_WORDS.has(word))
  )];

  if (queryTerms.length === 0) {
    return { results: [] };
  }

  const normalizedQuery = queryTerms.join(" ");

  const results = faqs
    .map(faq => {
      const questionTokens = new Set(tokenize(faq.question));
      const answerTokens = new Set(tokenize(faq.answer));
      const categoryTokens = new Set(tokenize(faq.category));

      let questionScore = 0;
      let answerScore = 0;
      let categoryScore = 0;

      const matchedContentTerms = new Set<string>();
      const matchedAllTerms = new Set<string>();

      for (const word of queryTerms) {
        const inQuestion = questionTokens.has(word);
        const inAnswer = answerTokens.has(word);
        const inCategory = categoryTokens.has(word);

        if (inQuestion) {
          questionScore += 4;
          matchedContentTerms.add(word);
        }

        if (inAnswer) {
          answerScore += 1;
          matchedContentTerms.add(word);
        }

        if (inCategory) {
          categoryScore += 2;
        }

        if (inQuestion || inAnswer || inCategory) {
          matchedAllTerms.add(word);
        }
      }

      // Category can contribute to relevance, but cannot qualify
      // an FAQ without at least one question/answer match.
      if (matchedContentTerms.size === 0) {
        return null;
      }

      const coverage = matchedAllTerms.size / queryTerms.length;
      const minimumMatches = Math.min(2, queryTerms.length);

      if (
        matchedAllTerms.size < minimumMatches ||
        coverage < 0.5
      ) {
        return null;
      }

      const normalizedQuestion = tokenize(faq.question)
        .filter(word => !STOP_WORDS.has(word))
        .join(" ");

      const phraseScore = normalizedQuestion.includes(normalizedQuery)
        ? 5
        : 0;

      return {
        faq,
        score: questionScore + answerScore + categoryScore + phraseScore
      };
    })
    .filter(
      (item): item is { faq: FAQ; score: number } => item !== null
    )
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.faq.updated_at.localeCompare(a.faq.updated_at)
    )
    .map(item => item.faq);

  return { results };
}
