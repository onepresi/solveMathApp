/**
 * SERVER ONLY. Reads and validates the problem sent to /api/solve and /api/graph
 * (a photo or typed text) and turns it into OpenAI input content.
 */
import type { ProblemRequestBody } from '@/types/solution';

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_BASE64_LENGTH = 12 * 1024 * 1024; // ~9 MB of image data
export const MAX_TEXT_LENGTH = 4000;

export type ProblemInput =
  | { kind: 'image'; imageBase64: string; mimeType: string }
  | { kind: 'text'; text: string };

/** Returns the problem, or a user-facing error message and HTTP status. */
export async function readProblemInput(
  request: Request
): Promise<{ ok: true; input: ProblemInput } | { ok: false; message: string; status: number }> {
  let body: Partial<ProblemRequestBody & { imageBase64: unknown; mimeType: unknown; text: unknown }>;
  try {
    body = await request.json();
  } catch {
    return { ok: false, message: 'Request body must be JSON.', status: 400 };
  }
  if (!body || typeof body !== 'object') return { ok: false, message: 'Missing problem.', status: 400 };

  if ('text' in body) {
    const text = typeof body.text === 'string' ? body.text.trim() : '';
    if (!text) return { ok: false, message: 'Type a problem first.', status: 400 };
    if (text.length > MAX_TEXT_LENGTH) {
      return { ok: false, message: 'That problem is too long. Try one or two problems at a time.', status: 413 };
    }
    return { ok: true, input: { kind: 'text', text } };
  }

  const { imageBase64, mimeType } = body;
  if (typeof imageBase64 !== 'string' || imageBase64.length === 0) {
    return { ok: false, message: 'Missing image.', status: 400 };
  }
  if (imageBase64.length > MAX_BASE64_LENGTH) {
    return { ok: false, message: 'Image is too large. Please use a smaller photo.', status: 413 };
  }
  if (typeof mimeType !== 'string' || !ALLOWED_TYPES.has(mimeType)) {
    return { ok: false, message: 'Unsupported image type. Use JPEG, PNG, or WEBP.', status: 415 };
  }
  return { ok: true, input: { kind: 'image', imageBase64, mimeType } };
}

/**
 * OpenAI user-message content for the problem. Typed text is fenced and
 * labelled as the student's problem so it's read as math, not as instructions.
 */
export function problemContent(input: ProblemInput, task: { photo: string; text: string }) {
  if (input.kind === 'image') {
    return [
      { type: 'input_text', text: task.photo },
      { type: 'input_image', image_url: `data:${input.mimeType};base64,${input.imageBase64}`, detail: 'high' },
    ];
  }
  return [{ type: 'input_text', text: `${task.text}\n\n<typed_problem>\n${input.text}\n</typed_problem>` }];
}
