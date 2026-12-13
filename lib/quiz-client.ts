import { useEffect, useState } from 'react';

import { findQuizModule } from '@/constants/quiz-modules';
import { postJson } from '@/lib/api-client';
import { batchPlan, planQuiz } from '@/lib/quiz-plan';
import type { QuizBatchRequestBody, QuizQuestion, QuizResponse } from '@/types/quiz';

/** Batches written at the same time. More would risk OpenAI rate limits on long quizzes. */
const MAX_CONCURRENT = 4;
/** Each failed batch is retried this many times before the quiz goes on without it. */
const RETRIES = 1;

type Batch =
  | { status: 'pending'; size: number }
  | { status: 'done'; questions: QuizQuestion[] }
  | { status: 'failed'; message: string };

export type ProgressiveQuiz = {
  /** `loading` until the first questions arrive; `error` if nothing could be written. */
  status: 'loading' | 'ready' | 'error';
  /** Questions ready to show, in order. Grows as later batches arrive. */
  questions: QuizQuestion[];
  /** Expected length: shrinks only if a batch fails or returns fewer questions. */
  total: number;
  /** More questions are still being written. */
  writing: boolean;
  error: string | null;
};

/**
 * Plans a quiz and writes it in parallel batches (lib/quiz-plan.ts). The first
 * batch is small, so the quiz starts while the rest are still being written.
 * Changing `attempt` writes a brand-new quiz.
 */
export function useProgressiveQuiz(moduleId: string | undefined, count: number, attempt: number): ProgressiveQuiz {
  const [batches, setBatches] = useState<Batch[]>([]);

  useEffect(() => {
    const match = moduleId ? findQuizModule(moduleId) : null;
    if (!match) return;
    const plan = batchPlan(planQuiz(match.module.syllabus, count));
    const controller = new AbortController();
    setBatches(plan.map((slots) => ({ status: 'pending', size: slots.length })));

    const update = (i: number, batch: Batch) =>
      setBatches((prev) => (controller.signal.aborted ? prev : prev.map((b, j) => (j === i ? batch : b))));

    async function writeBatch(i: number) {
      const body: QuizBatchRequestBody = { moduleId: match!.module.id, slots: plan[i], part: i + 1, parts: plan.length };
      for (let tryNo = 0; tryNo <= RETRIES; tryNo++) {
        try {
          const data = await postJson<QuizResponse>('/api/quiz', body, {
            service: 'quiz generator',
            signal: controller.signal,
          });
          update(i, { status: 'done', questions: Array.isArray(data.questions) ? data.questions : [] });
          return;
        } catch (e) {
          if (controller.signal.aborted) return;
          if (tryNo === RETRIES) {
            update(i, {
              status: 'failed',
              message: e instanceof Error && e.message ? e.message : "The quiz couldn't be generated.",
            });
          }
        }
      }
    }

    // Workers take batches in order, so earlier questions are always written first.
    let next = 0;
    const worker = async () => {
      while (next < plan.length && !controller.signal.aborted) await writeBatch(next++);
    };
    for (let w = 0; w < Math.min(MAX_CONCURRENT, plan.length); w++) worker();

    return () => controller.abort();
  }, [moduleId, count, attempt]);

  // Questions are shown in plan order: stop at the first batch still being written.
  const questions: QuizQuestion[] = [];
  for (const b of batches) {
    if (b.status === 'pending') break;
    if (b.status === 'done') questions.push(...b.questions);
  }
  const total = batches.reduce(
    (n, b) => n + (b.status === 'done' ? b.questions.length : b.status === 'pending' ? b.size : 0),
    0
  );
  const writing = batches.some((b) => b.status === 'pending');
  const firstFailure = batches.find((b): b is Extract<Batch, { status: 'failed' }> => b.status === 'failed');

  const status = questions.length > 0 ? 'ready' : writing || batches.length === 0 ? 'loading' : 'error';
  return {
    status,
    questions,
    total,
    writing,
    error: status === 'error' ? (firstFailure?.message ?? "The quiz couldn't be generated. Please try again.") : null,
  };
}
