/**
 * Shapes shared between the client and the /api/lesson route.
 * Keep this file free of secrets and server-only imports.
 */
import type { QuizQuestion } from '@/types/quiz';

/** A lesson on one syllabus subtopic of a module, or on a concept from the student's saved problems. */
export type LessonTopicRequest = { moduleId: string; subtopic: string } | { concept: string };

/**
 * Lessons are written in two halves at the same time, so the explanation can be
 * shown while the examples and checks are still being written.
 */
export type LessonPart = 'core' | 'practice';

export type LessonRequestBody = LessonTopicRequest & { part: LessonPart };

export const MAX_CONCEPT_LENGTH = 120;

export type LessonSection = {
  heading: string;
  /** Plain text; paragraphs separated by blank lines. */
  body: string;
  /** Key formula or definition for this section, one per line, or null. */
  formula: string | null;
};

export type WorkedExample = {
  problem: string;
  steps: { explanation: string; work: string }[];
  answer: string;
};

/** The explanation: written first and shown as soon as it arrives. */
export type LessonCore = {
  title: string;
  /** What the student will be able to do after the lesson. */
  summary: string;
  prerequisites: string[];
  sections: LessonSection[];
};

/** Worked examples, mistakes, checks, and recap: written alongside the core. */
export type LessonPractice = {
  examples: WorkedExample[];
  commonMistakes: string[];
  /** Short multiple-choice checks with options already shuffled. */
  checks: QuizQuestion[];
  /** One-paragraph recap. */
  recap: string;
};

export type Lesson = LessonCore & LessonPractice;

export type LessonErrorBody = { error: string };
