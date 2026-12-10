import { postJson } from '@/lib/api-client';
import type { QuizLength, QuizQuestion, QuizRequestBody, QuizResponse } from '@/types/quiz';

/** Asks our own /api/quiz route to write a fresh AI-generated quiz for a module. */
export async function fetchQuiz(moduleId: string, count: QuizLength, signal?: AbortSignal): Promise<QuizQuestion[]> {
  const body: QuizRequestBody = { moduleId, count };
  const data = await postJson<QuizResponse>('/api/quiz', body, { service: 'quiz generator', signal });
  if (!Array.isArray(data.questions) || data.questions.length === 0) {
    throw new Error("The quiz came back empty. Please try again.");
  }
  return data.questions;
}
