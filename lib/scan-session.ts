import type { PickedPhoto } from '@/hooks/use-photo-picker';

/** What the student wants solved or graphed: a photo, or the problem typed out. */
export type ProblemInput = { kind: 'photo'; photo: PickedPhoto } | { kind: 'text'; text: string };

/**
 * Hands the current problem from the Dashboard to the Solution and Graph screens.
 * Photos are too large for route params, so we keep the current one in memory.
 */
let current: ProblemInput | null = null;

export function setProblemInput(input: ProblemInput) {
  current = input;
}

export function getProblemInput() {
  return current;
}
