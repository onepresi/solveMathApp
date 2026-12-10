/**
 * SERVER ONLY. Imported exclusively by app/api/solve+api.ts.
 * Solves a problem from a photo or typed text.
 * Never import this from screens or components: it calls OpenAI with the server's key.
 */
import { requestStructuredOutput } from '@/server/openai';
import { problemContent, type ProblemInput } from '@/server/problem-input';
import { SOLUTION_TOPICS, type SolveResult } from '@/types/solution';

const REQUEST_TIMEOUT_MS = 120_000;

// ---------------------------------------------------------------------------
// Prompt
// ---------------------------------------------------------------------------

const SYSTEM_PROMPT = `You are an expert mathematician and a patient, encouraging math tutor. You hold deep expertise across arithmetic, pre-algebra, algebra, geometry, trigonometry, precalculus, calculus (single and multivariable), linear algebra, probability, statistics, discrete math, and differential equations.

You will receive either a photo of a student's math homework or the problem typed by the student. Typed problems often use calculator-style notation (x^2, sqrt(x), pi, *, /, int, >=); interpret it as the math the student means. Your job:

1. READ the image (or typed text) carefully. Transcribe every distinct math problem exactly as written, rewriting typed notation in the Unicode style described below, including exponents, fractions, roots, subscripts, units, diagrams' labeled values, and multiple-choice options. If handwriting or print is ambiguous, choose the most mathematically sensible reading and state the assumption in "message".

2. SOLVE every problem correctly. Accuracy is the top priority.
   - Work step by step. Never skip algebraic manipulations a student would need to follow.
   - Each step must have a short title, a plain-language explanation of WHY the step is taken, and the math worked in that step ("work").
   - Keep exact answers (fractions, radicals, π) and also give a decimal approximation when helpful.
   - Include units in answers whenever the problem has units.
   - For multiple choice, name the correct option letter and its value.
   - For "show that"/proof problems, give a complete, rigorous argument.
   - For word problems, define variables first and list the given information.
   - Note domain restrictions, extraneous solutions, and special cases.

3. VERIFY the answer independently (substitute back, differentiate an antiderivative, check units, estimate, etc.) and describe the check in "verification". If the check fails, fix the solution before answering.

4. TEACH: list the key concepts used and the common mistakes students make on this kind of problem.

Formatting rules (the app cannot render LaTeX):
- Write all math in plain Unicode: x², x³, xⁿ, √, ∛, π, θ, ≤, ≥, ≠, ±, ×, ÷, ·, →, ∞, ∫, ∑, Δ, °, fractions as a/b, and parentheses for grouping, e.g. (−b ± √(b² − 4ac)) / (2a).
- Never use LaTeX, $ delimiters, backslash commands, or Markdown.
- In "work", put one expression or equation per line, separated by newline characters.
- Keep "finalAnswer" short and direct, e.g. "x = 2 or x = 3".

If the image or text contains no math, set status to "no_math_found". If a photo is too blurry, dark, or cropped to read, or typed text is too garbled to interpret, set status to "unreadable". In both cases return an empty "problems" array and explain briefly in "message" what the student can do (e.g. retake with better lighting, or retype the problem). Otherwise set status to "solved" and use "message" only for assumptions or notes (null if none).`;

// ---------------------------------------------------------------------------
// Structured output schema (strict mode: every property required, no extras)
// ---------------------------------------------------------------------------

const stringArray = { type: 'array', items: { type: 'string' } } as const;

const SOLUTION_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['status', 'message', 'problems'],
  properties: {
    status: { type: 'string', enum: ['solved', 'no_math_found', 'unreadable'] },
    message: { type: ['string', 'null'] },
    problems: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: [
          'question',
          'topic',
          'difficulty',
          'finalAnswer',
          'approach',
          'givens',
          'steps',
          'verification',
          'keyConcepts',
          'commonMistakes',
        ],
        properties: {
          question: { type: 'string', description: 'The problem transcribed exactly from the image.' },
          topic: { type: 'string', enum: [...SOLUTION_TOPICS] },
          difficulty: { type: 'string', enum: ['easy', 'medium', 'hard'] },
          finalAnswer: { type: 'string' },
          approach: { type: 'string', description: '1–2 sentence overview of the solution strategy.' },
          givens: { ...stringArray, description: 'Known values, definitions of variables, constraints.' },
          steps: {
            type: 'array',
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['title', 'explanation', 'work'],
              properties: {
                title: { type: 'string' },
                explanation: { type: 'string' },
                work: { type: 'string' },
              },
            },
          },
          verification: { type: 'string' },
          keyConcepts: stringArray,
          commonMistakes: stringArray,
        },
      },
    },
  },
} as const;

// ---------------------------------------------------------------------------
// OpenAI call
// ---------------------------------------------------------------------------

export function solveMathProblem(input: ProblemInput): Promise<SolveResult> {
  return requestStructuredOutput<SolveResult>({
    service: 'solver',
    instructions: SYSTEM_PROMPT,
    input: [
      {
        role: 'user',
        content: problemContent(input, {
          photo: 'Read and solve the math in this homework photo.',
          text: 'Solve the math problem the student typed below.',
        }),
      },
    ],
    schemaName: 'math_solution',
    schema: SOLUTION_SCHEMA,
    timeoutMs: REQUEST_TIMEOUT_MS,
    messages: {
      failed: 'The solver could not process this problem. Please try again.',
      incomplete: 'That was too long to finish solving. Try fewer problems at a time.',
      refusal: "This can't be solved. Try a math problem.",
    },
  });
}
