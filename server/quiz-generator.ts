/**
 * SERVER ONLY. Imported exclusively by app/api/quiz+api.ts.
 * Never import this from screens or components: it calls OpenAI with the server's key.
 */
import type { QuizModule, QuizSection } from '@/constants/quiz-modules';
import { MCQ_ITEM_SCHEMA, toQuizQuestions, UNICODE_MATH_RULES, type RawMcq } from '@/server/mcq';
import { requestStructuredOutput } from '@/server/openai';
import type { QuizSlot } from '@/lib/quiz-plan';
import type { QuizQuestion } from '@/types/quiz';

/** One batch at higher reasoning effort can take a couple of minutes. */
const REQUEST_TIMEOUT_MS = 180_000;

// ---------------------------------------------------------------------------
// Prompt
// ---------------------------------------------------------------------------

const SYSTEM_PROMPT = `You are an experienced university mathematics lecturer who writes multiple-choice practice quizzes for undergraduate students. Your questions are accurate, well posed, and pitched at the level of the named module.

Writing each question:
- Make it self-contained and solvable with pen and paper in a few minutes. Never rely on a diagram, graph, or table the student cannot see; describe everything in words and symbols.
- Mix computational questions (evaluate, solve, find) with conceptual ones (which statement is true, which condition is needed, identify the counterexample).
- Give exactly one correct answer and three distractors. Distractors must be plausible results of real student mistakes (sign errors, a missed chain-rule factor, a wrong theorem hypothesis, an off-by-one count), and each must be definitely wrong.
- Never use "all of the above", "none of the above", "both A and B", or refer to options by letter or position: the options are shuffled before the student sees them.
- Keep the correct answer and the distractors similar in length and form, so the answer cannot be guessed from its shape.
- Do not repeat a question or ask two questions that test the same thing in the same way.

Accuracy is the top priority. Solve every question yourself and check the result (substitute back, differentiate, recount, test a special case) before writing it. If a question turns out ambiguous or to have more than one defensible answer, replace it.

Explanation: 2–5 short sentences showing the key working that leads to the correct answer, then one sentence naming the mistake behind the most tempting distractor. Put key equations on their own lines.

${UNICODE_MATH_RULES}`;

function buildUserPrompt(section: QuizSection, module: QuizModule, slots: QuizSlot[], part: number, parts: number) {
  const intro =
    parts > 1
      ? `Write part ${part} of ${parts} of a multiple-choice practice quiz`
      : 'Write a multiple-choice practice quiz';
  const overlap =
    parts > 1
      ? `\n\nThe other parts are written separately and may test the same subtopics. Avoid the single most standard textbook example of each subtopic; vary the functions, numbers, objects, and contexts you use.`
      : '';
  return `${intro} for the undergraduate module "${module.name}" (${section.name}, typically taken in year ${module.year}): ${module.summary}.

Write exactly ${slots.length} questions, one for each line below, in this order. Each question must test the given subtopic at the given difficulty for a student taking this module:
${slots.map((s, i) => `${i + 1}. ${s.subtopic} (${s.difficulty})`).join('\n')}${overlap}`;
}

// ---------------------------------------------------------------------------
// Structured output schema (strict mode: every property required, no extras)
// ---------------------------------------------------------------------------

const QUIZ_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['questions'],
  properties: {
    questions: { type: 'array', items: MCQ_ITEM_SCHEMA },
  },
} as const;

// ---------------------------------------------------------------------------
// Generate one batch (the app plans the quiz and requests batches in parallel)
// ---------------------------------------------------------------------------

export async function generateQuizBatch(
  section: QuizSection,
  module: QuizModule,
  slots: QuizSlot[],
  part: number,
  parts: number
): Promise<QuizQuestion[]> {
  const raw = await requestStructuredOutput<{ questions: RawMcq[] }>({
    service: 'quiz generator',
    instructions: SYSTEM_PROMPT,
    input: [
      { role: 'user', content: [{ type: 'input_text', text: buildUserPrompt(section, module, slots, part, parts) }] },
    ],
    schemaName: 'math_quiz',
    schema: QUIZ_SCHEMA,
    timeoutMs: REQUEST_TIMEOUT_MS,
    // Low effort writes quiz batches about 2× faster; answer keys stayed correct in testing.
    effort: process.env.OPENAI_QUIZ_REASONING_EFFORT || 'low',
    messages: {
      failed: "The quiz couldn't be generated. Please try again.",
      incomplete: "The quiz couldn't be finished. Please try again.",
      refusal: "A quiz couldn't be written for this module. Please try another.",
    },
  });
  return toQuizQuestions(raw.questions, '[quiz generator]');
}
