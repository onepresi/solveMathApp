import { readProblemInput } from '@/server/problem-input';
import { solveMathProblem } from '@/server/math-solver';
import { AIServiceError } from '@/server/openai';
import type { SolveErrorBody } from '@/types/solution';

function error(message: string, status: number) {
  return Response.json({ error: message } satisfies SolveErrorBody, { status });
}

/** POST /api/solve  { imageBase64, mimeType } or { text } → SolveResult */
export async function POST(request: Request) {
  const input = await readProblemInput(request);
  if (!input.ok) return error(input.message, input.status);

  try {
    const result = await solveMathProblem(input.input);
    return Response.json(result);
  } catch (e) {
    if (e instanceof AIServiceError) return error(e.message, e.status);
    if (e instanceof Error && e.name === 'TimeoutError') {
      return error('Solving took too long. Please try again.', 504);
    }
    console.error('[solve] unexpected error', e);
    return error('Something went wrong while solving. Please try again.', 500);
  }
}
