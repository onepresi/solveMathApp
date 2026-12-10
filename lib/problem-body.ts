import { prepareImageForUpload } from '@/lib/prepare-image';
import type { ProblemInput } from '@/lib/scan-session';
import type { ProblemRequestBody } from '@/types/solution';

/** Request body for /api/solve and /api/graph. Photos are downscaled and JPEG-encoded first. */
export async function toProblemBody(input: ProblemInput): Promise<ProblemRequestBody> {
  if (input.kind === 'text') return { text: input.text };
  const { photo } = input;
  const { base64, mimeType } = await prepareImageForUpload(photo.uri, photo.width, photo.height);
  return { imageBase64: base64, mimeType };
}
