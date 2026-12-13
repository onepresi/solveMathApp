/**
 * Shapes shared between the client and the /api/quiz route.
 * Keep this file free of secrets and server-only imports.
 */

/** How many questions a quiz can have. */
export const QUIZ_LENGTHS = [5, 10, 15, 20, 30, 40, 50] as const;
export type QuizLength = (typeof QUIZ_LENGTHS)[number];
export const DEFAULT_QUIZ_LENGTH: QuizLength = 10;

/** `instant`: show right/wrong after each question. `end`: review everything when the quiz is done. */
export type QuizFeedbackMode = 'instant' | 'end';

export type QuizQuestion = {
  question: string;
  /** Syllabus area the question tests, e.g. "Integration by parts". */
  subtopic: string;
  difficulty: 'easy' | 'medium' | 'hard';
  /** Four answer options, already shuffled. */
  choices: string[];
  correctIndex: number;
  /** Worked reasoning for the correct answer. */
  explanation: string;
};

export type QuizResponse = {
  moduleId: string;
  questions: QuizQuestion[];
};

/** One batch of a quiz planned by the app (lib/quiz-plan.ts). */
export type QuizBatchRequestBody = {
  moduleId: string;
  slots: { subtopic: string; difficulty: QuizQuestion['difficulty'] }[];
  /** 1-based position of this batch, and how many batches the quiz has. */
  part: number;
  parts: number;
};

export type QuizErrorBody = { error: string };

export function isQuizLength(n: unknown): n is QuizLength {
  return QUIZ_LENGTHS.includes(n as QuizLength);
}
