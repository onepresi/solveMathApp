import { postJson } from '@/lib/api-client';
import { toProblemBody } from '@/lib/problem-body';
import type { ProblemInput } from '@/lib/scan-session';
import type { GraphResult } from '@/types/graph';

/** Sends a photo or typed problem to our own /api/graph route, which reads the equations to plot. */
export async function graphProblem(input: ProblemInput, signal?: AbortSignal): Promise<GraphResult> {
  const body = await toProblemBody(input);
  return postJson<GraphResult>('/api/graph', body, { service: 'grapher', signal });
}
