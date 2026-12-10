import { readGraph } from '@/server/graph-reader';
import { readProblemInput } from '@/server/problem-input';
import { AIServiceError } from '@/server/openai';
import type { GraphErrorBody } from '@/types/graph';

function error(message: string, status: number) {
  return Response.json({ error: message } satisfies GraphErrorBody, { status });
}

/** POST /api/graph  { imageBase64, mimeType } or { text } → GraphResult */
export async function POST(request: Request) {
  const input = await readProblemInput(request);
  if (!input.ok) return error(input.message, input.status);

  try {
    const result = await readGraph(input.input);
    return Response.json(result);
  } catch (e) {
    if (e instanceof AIServiceError) return error(e.message, e.status);
    if (e instanceof Error && e.name === 'TimeoutError') {
      return error('Reading the equations took too long. Please try again.', 504);
    }
    console.error('[graph] unexpected error', e);
    return error('Something went wrong while graphing. Please try again.', 500);
  }
}
