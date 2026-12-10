import { findQuizModule } from '@/constants/quiz-modules';
import { AIServiceError } from '@/server/openai';
import { generateQuiz } from '@/server/quiz-generator';
import { isQuizLength, type QuizErrorBody, type QuizRequestBody, type QuizResponse } from '@/types/quiz';

function error(message: string, status: number) {
  return Response.json({ error: message } satisfies QuizErrorBody, { status });
}

/** POST /api/quiz  { moduleId, count } → QuizResponse */
export async function POST(request: Request) {
  let body: Partial<QuizRequestBody>;
  try {
    body = await request.json();
  } catch {
    return error('Request body must be JSON.', 400);
  }

  const { moduleId, count } = body;
  const match = typeof moduleId === 'string' ? findQuizModule(moduleId) : null;
  if (!match) return error('Unknown module.', 400);
  if (!isQuizLength(count)) return error('Unsupported number of questions.', 400);

  try {
    const questions = await generateQuiz(match.section, match.module, count);
    return Response.json({ moduleId: match.module.id, questions } satisfies QuizResponse);
  } catch (e) {
    if (e instanceof AIServiceError) return error(e.message, e.status);
    if (e instanceof Error && e.name === 'TimeoutError') {
      return error('Writing the quiz took too long. Please try again, or choose fewer questions.', 504);
    }
    console.error('[quiz] unexpected error', e);
    return error('Something went wrong while writing your quiz. Please try again.', 500);
  }
}
