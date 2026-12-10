import { postJson } from '@/lib/api-client';
import { toProblemBody } from '@/lib/problem-body';
import type { ProblemInput } from '@/lib/scan-session';
import type { SolveResult } from '@/types/solution';

/** Sends a photo or typed problem to our own /api/solve route. The OpenAI key lives only on the server. */
export async function solveProblem(input: ProblemInput, signal?: AbortSignal): Promise<SolveResult> {
  const body = await toProblemBody(input);
  return postJson<SolveResult>('/api/solve', body, { service: 'solver', signal });
}
