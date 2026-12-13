/**
 * SERVER ONLY. Shared OpenAI Responses API call with strict JSON output.
 * Never import this from screens or components: it reads OPENAI_API_KEY.
 */

const OPENAI_URL = 'https://api.openai.com/v1/responses';
const DEFAULT_MODEL = 'gpt-6-astra';
const DEFAULT_EFFORT = 'medium';

/** An error whose message is safe to show to the user, with the HTTP status to return. */
export class AIServiceError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
  }
}

type StructuredRequest = {
  /** Short name used in logs and user-facing errors, e.g. "solver". */
  service: string;
  instructions: string;
  input: unknown[];
  schemaName: string;
  schema: object;
  timeoutMs: number;
  /** Reasoning effort for this task; falls back to OPENAI_REASONING_EFFORT, then medium. */
  effort?: string;
  messages: {
    /** OpenAI rejected the request for a reason other than auth, credits, or rate limits. */
    failed: string;
    /** The model ran out of output tokens. */
    incomplete: string;
    /** The model refused. */
    refusal: string;
  };
};

type ResponsesApiOutput = {
  status?: string;
  incomplete_details?: { reason?: string } | null;
  error?: { message?: string; type?: string; code?: string } | null;
  output?: {
    type: string;
    content?: { type: string; text?: string; refusal?: string }[];
  }[];
};

/** Calls the Responses API and returns the parsed JSON matching `schema`. Throws AIServiceError. */
export async function requestStructuredOutput<T>(req: StructuredRequest): Promise<T> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new AIServiceError('The server is missing OPENAI_API_KEY. Add it to your .env file.', 500);
  }

  const res = await fetch(OPENAI_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    signal: AbortSignal.timeout(req.timeoutMs),
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL || DEFAULT_MODEL,
      reasoning: { effort: req.effort || process.env.OPENAI_REASONING_EFFORT || DEFAULT_EFFORT },
      instructions: req.instructions,
      input: req.input,
      text: {
        format: { type: 'json_schema', name: req.schemaName, strict: true, schema: req.schema },
      },
      store: false,
    }),
  });

  const data = (await res.json().catch(() => ({}))) as ResponsesApiOutput;
  const tag = `[${req.service}]`;

  if (!res.ok) {
    console.error(tag, 'OpenAI error', res.status, JSON.stringify(data.error));
    if (res.status === 401) throw new AIServiceError('The OpenAI API key was rejected. Check OPENAI_API_KEY.', 500);
    const outOfCredits =
      data.error?.type === 'insufficient_quota' ||
      data.error?.code === 'insufficient_quota' ||
      data.error?.code === 'credit_balance_exhausted';
    if (outOfCredits) {
      throw new AIServiceError(
        `The ${req.service} is unavailable: the OpenAI account has no API credits remaining.`,
        503
      );
    }
    if (res.status === 429) {
      throw new AIServiceError(`The ${req.service} is busy right now. Please try again in a moment.`, 429);
    }
    throw new AIServiceError(req.messages.failed, 502);
  }

  if (data.status === 'incomplete') {
    console.error(tag, 'incomplete response', data.incomplete_details?.reason);
    throw new AIServiceError(req.messages.incomplete, 502);
  }

  const content = data.output?.find((o) => o.type === 'message')?.content ?? [];
  if (content.some((c) => c.type === 'refusal')) {
    throw new AIServiceError(req.messages.refusal, 422);
  }

  const text = content.find((c) => c.type === 'output_text')?.text;
  if (!text) throw new AIServiceError(`The ${req.service} returned an empty answer. Please try again.`, 502);

  try {
    return JSON.parse(text) as T;
  } catch {
    throw new AIServiceError(`The ${req.service} returned an unexpected answer. Please try again.`, 502);
  }
}
