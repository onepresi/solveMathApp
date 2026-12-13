/**
 * SERVER ONLY. Multiple-choice questions shared by quizzes and lesson checks:
 * the JSON schema the model fills in, and validation + option shuffling.
 */
import type { QuizQuestion } from '@/types/quiz';

export const CHOICES_PER_QUESTION = 4;

/** Schema for one question. The model writes the correct answer separately; the server shuffles it in. */
export const MCQ_ITEM_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['question', 'subtopic', 'difficulty', 'correctAnswer', 'distractors', 'explanation'],
  properties: {
    question: { type: 'string' },
    subtopic: { type: 'string', description: 'The syllabus subtopic this question tests.' },
    difficulty: { type: 'string', enum: ['easy', 'medium', 'hard'] },
    correctAnswer: { type: 'string', description: 'The single correct option.' },
    distractors: {
      type: 'array',
      items: { type: 'string' },
      description: `Exactly ${CHOICES_PER_QUESTION - 1} wrong but plausible options.`,
    },
    explanation: { type: 'string' },
  },
} as const;

export type RawMcq = {
  question: string;
  subtopic: string;
  difficulty: QuizQuestion['difficulty'];
  correctAnswer: string;
  distractors: string[];
  explanation: string;
};

/** Validates generated questions and shuffles their options, dropping any that are unusable. */
export function toQuizQuestions(raw: RawMcq[] | undefined, logTag: string): QuizQuestion[] {
  const all = raw ?? [];
  const questions = all.map(toQuizQuestion).filter((q): q is QuizQuestion => q !== null);
  if (questions.length < all.length) {
    console.warn(logTag, 'dropped', all.length - questions.length, 'malformed questions');
  }
  return questions;
}

function toQuizQuestion(q: RawMcq): QuizQuestion | null {
  const correct = q.correctAnswer?.trim();
  const distractors = [...new Set((q.distractors ?? []).map((d) => d.trim()))].filter((d) => d && d !== correct);
  if (!q.question?.trim() || !correct || distractors.length < CHOICES_PER_QUESTION - 1) return null;

  const choices = shuffle([correct, ...distractors.slice(0, CHOICES_PER_QUESTION - 1)]);
  return {
    question: q.question.trim(),
    subtopic: q.subtopic?.trim() ?? '',
    difficulty: q.difficulty,
    choices,
    correctIndex: choices.indexOf(correct),
    explanation: q.explanation?.trim() ?? '',
  };
}

export function shuffle<T>(items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Plain-Unicode math rules shared by every prompt (the app cannot render LaTeX). */
export const UNICODE_MATH_RULES = `Formatting rules (the app cannot render LaTeX):
- Write all math in plain Unicode: x², x³, xⁿ, √, ∛, π, θ, ε, δ, ≤, ≥, ≠, ±, ×, ÷, ·, →, ∞, ∫, ∑, ∏, ∂, ∇, ∈, ⊆, ∪, ∩, ∀, ∃, ℝ, ℤ, ℚ, ℂ, ℕ, fractions as a/b, and parentheses for grouping, e.g. (−b ± √(b² − 4ac)) / (2a).
- Write matrices row by row, e.g. [[1, 2], [3, 4]].
- Never use LaTeX, $ delimiters, backslash commands, or Markdown.`;
