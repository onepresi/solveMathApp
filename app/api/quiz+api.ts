import { findQuizModule } from '@/constants/quiz-modules';
import { MAX_BATCH_SIZE, type QuizSlot } from '@/lib/quiz-plan';
import { AIServiceError } from '@/server/openai';
import { generateQuizBatch } from '@/server/quiz-generator';
import type { QuizBatchRequestBody, QuizErrorBody, QuizResponse } from '@/types/quiz';

const DIFFICULTIES = new Set(['easy', 'medium', 'hard']);
const MAX_PARTS = 20;

function error(message: string, status: number) {
  return Response.json({ error: message } satisfies QuizErrorBody, { status });
}

/**
 * POST /api/quiz  { moduleId, slots, part, parts } → QuizResponse
 * Writes one batch of a quiz the app has planned (see lib/quiz-plan.ts).
 */
export async function POST(request: Request) {
  let body: Partial<QuizBatchRequestBody>;
  try {
    body = await request.json();
  } catch {
    return error('Request body must be JSON.', 400);
  }

  const match = typeof body.moduleId === 'string' ? findQuizModule(body.moduleId) : null;
  if (!match) return error('Unknown module.', 400);

  // Every slot must name a syllabus subtopic, so clients can't send arbitrary prompts.
  const slots = body.slots;
  const validSlots =
    Array.isArray(slots) &&
    slots.length >= 1 &&
    slots.length <= MAX_BATCH_SIZE &&
    slots.every(
      (s: QuizSlot) =>
        s && typeof s === 'object' && match.module.syllabus.includes(s.subtopic) && DIFFICULTIES.has(s.difficulty)
    );
  if (!validSlots) return error('Unsupported quiz request.', 400);

  const parts = Number.isInteger(body.parts) && body.parts! >= 1 && body.parts! <= MAX_PARTS ? body.parts! : 1;
  const part = Number.isInteger(body.part) && body.part! >= 1 && body.part! <= parts ? body.part! : 1;

  try {
    const questions = await generateQuizBatch(match.section, match.module, slots, part, parts);
    if (questions.length === 0) return error("The quiz couldn't be generated. Please try again.", 502);
    return Response.json({ moduleId: match.module.id, questions } satisfies QuizResponse);
  } catch (e) {
    if (e instanceof AIServiceError) return error(e.message, e.status);
    if (e instanceof Error && e.name === 'TimeoutError') {
      return error('Writing the quiz took too long. Please try again.', 504);
    }
    console.error('[quiz] unexpected error', e);
    return error('Something went wrong while writing your quiz. Please try again.', 500);
  }
}
