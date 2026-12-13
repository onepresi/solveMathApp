/**
 * Plans a quiz before any question is written: each question gets a subtopic
 * and a difficulty, and the plan is split into batches the server writes in
 * parallel. The first batch is small so the quiz can start while the rest
 * are still being written. Pure TypeScript: shared by the app and the server.
 */
import type { QuizQuestion } from '@/types/quiz';

export type QuizSlot = { subtopic: string; difficulty: QuizQuestion['difficulty'] };

/** Questions in the first batch, so the quiz starts quickly. */
export const FIRST_BATCH_SIZE = 3;
/** Most questions the server writes in one request. */
export const MAX_BATCH_SIZE = 5;

const EASY_SHARE = 0.3;
const HARD_SHARE = 0.2;
const RANK = { easy: 0, medium: 1, hard: 2 } as const;

/**
 * Covers the syllabus evenly (shuffled, so repeat quizzes differ) with about
 * 30% easy, 50% medium, 20% hard questions, ordered easiest first.
 */
export function planQuiz(syllabus: readonly string[], count: number): QuizSlot[] {
  const subtopics = shuffle(syllabus);
  const easy = Math.round(count * EASY_SHARE);
  const hard = Math.round(count * HARD_SHARE);
  const difficulties = shuffle<QuizSlot['difficulty']>([
    ...Array<QuizSlot['difficulty']>(easy).fill('easy'),
    ...Array<QuizSlot['difficulty']>(count - easy - hard).fill('medium'),
    ...Array<QuizSlot['difficulty']>(hard).fill('hard'),
  ]);
  return Array.from({ length: count }, (_, i) => ({ subtopic: subtopics[i % subtopics.length], difficulty: difficulties[i] }))
    // Stable sort: easiest first, syllabus spread kept within each level.
    .sort((a, b) => RANK[a.difficulty] - RANK[b.difficulty]);
}

/** A small first batch, then near-equal batches of at most MAX_BATCH_SIZE. */
export function batchPlan(slots: QuizSlot[]): QuizSlot[][] {
  const first = slots.slice(0, FIRST_BATCH_SIZE);
  const rest = slots.slice(FIRST_BATCH_SIZE);
  const batches = [first];
  if (rest.length > 0) {
    const n = Math.ceil(rest.length / MAX_BATCH_SIZE);
    const base = Math.floor(rest.length / n);
    const extra = rest.length % n;
    let start = 0;
    for (let b = 0; b < n; b++) {
      const size = base + (b < extra ? 1 : 0);
      batches.push(rest.slice(start, start + size));
      start += size;
    }
  }
  return batches;
}

function shuffle<T>(items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
