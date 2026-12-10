/**
 * SERVER ONLY. Imported exclusively by app/api/quiz+api.ts.
 * Never import this from screens or components: it calls OpenAI with the server's key.
 */
import type { QuizModule, QuizSection } from '@/constants/quiz-modules';
import { AIServiceError, requestStructuredOutput } from '@/server/openai';
import type { QuizLength, QuizQuestion } from '@/types/quiz';

/** One batch at higher reasoning effort can take a couple of minutes. */
const REQUEST_TIMEOUT_MS = 240_000;
const CHOICES_PER_QUESTION = 4;
/**
 * Long quizzes are written in parallel batches of at most this many questions.
 * Smaller requests finish faster and stay well inside the output and time limits.
 */
const MAX_BATCH_SIZE = 10;
/** Target difficulty mix for a whole quiz; medium takes the remainder. */
const EASY_SHARE = 0.3;
const HARD_SHARE = 0.2;
const DIFFICULTY_RANK = { easy: 0, medium: 1, hard: 2 } as const;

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

Formatting rules (the app cannot render LaTeX):
- Write all math in plain Unicode: x², x³, xⁿ, √, ∛, π, θ, ε, δ, ≤, ≥, ≠, ±, ×, ÷, ·, →, ∞, ∫, ∑, ∏, ∂, ∇, ∈, ⊆, ∪, ∩, ∀, ∃, ℝ, ℤ, ℚ, ℂ, ℕ, fractions as a/b, and parentheses for grouping, e.g. (−b ± √(b² − 4ac)) / (2a).
- Write matrices row by row, e.g. [[1, 2], [3, 4]].
- Never use LaTeX, $ delimiters, backslash commands, or Markdown.`;

/** What one question must test. */
type Slot = { subtopic: string; difficulty: QuizQuestion['difficulty'] };

/**
 * Assigns every question a subtopic and difficulty before any batch is written,
 * so parallel batches cover the syllabus evenly and repeated subtopics get
 * different difficulties instead of near-duplicate questions.
 */
function planQuiz(module: QuizModule, count: number): Slot[] {
  // Shuffle so repeated quizzes on the same module lead with different subtopics.
  const subtopics = shuffle(module.syllabus);
  const easy = Math.round(count * EASY_SHARE);
  const hard = Math.round(count * HARD_SHARE);
  const difficulties = shuffle<QuizQuestion['difficulty']>([
    ...Array<QuizQuestion['difficulty']>(easy).fill('easy'),
    ...Array<QuizQuestion['difficulty']>(count - easy - hard).fill('medium'),
    ...Array<QuizQuestion['difficulty']>(hard).fill('hard'),
  ]);
  return Array.from({ length: count }, (_, i) => ({
    subtopic: subtopics[i % subtopics.length],
    difficulty: difficulties[i],
  }));
}

/** Splits the plan into near-equal batches of at most MAX_BATCH_SIZE. */
function toBatches(slots: Slot[]): Slot[][] {
  const batchCount = Math.ceil(slots.length / MAX_BATCH_SIZE);
  const base = Math.floor(slots.length / batchCount);
  const extra = slots.length % batchCount;
  const batches: Slot[][] = [];
  let start = 0;
  for (let b = 0; b < batchCount; b++) {
    const size = base + (b < extra ? 1 : 0);
    batches.push(slots.slice(start, start + size));
    start += size;
  }
  return batches;
}

function buildUserPrompt(section: QuizSection, module: QuizModule, slots: Slot[], part: number, parts: number) {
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
    questions: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['question', 'subtopic', 'difficulty', 'correctAnswer', 'distractors', 'explanation'],
        properties: {
          question: { type: 'string' },
          subtopic: { type: 'string', description: 'The syllabus subtopic this question tests.' },
          difficulty: { type: 'string', enum: ['easy', 'medium', 'hard'] },
          correctAnswer: { type: 'string', description: 'The single correct option.' },
          distractors: {
            type: 'array',
            items: { type: 'string' },
            description: `Exactly ${CHOICES_PER_QUESTION - 1} wrong but plausible options.`,
          },
          explanation: { type: 'string' },
        },
      },
    },
  },
} as const;

type RawQuestion = {
  question: string;
  subtopic: string;
  difficulty: QuizQuestion['difficulty'];
  correctAnswer: string;
  distractors: string[];
  explanation: string;
};

// ---------------------------------------------------------------------------
// Generate
// ---------------------------------------------------------------------------

export async function generateQuiz(section: QuizSection, module: QuizModule, count: QuizLength): Promise<QuizQuestion[]> {
  const batches = toBatches(planQuiz(module, count));
  const results = await Promise.allSettled(
    batches.map((slots, i) => generateBatch(section, module, slots, i + 1, batches.length))
  );

  const failures = results.filter((r): r is PromiseRejectedResult => r.status === 'rejected');
  if (failures.length === results.length) throw failures[0].reason;
  if (failures.length > 0) {
    // Better a slightly shorter quiz than none: the client shows the real question count.
    console.warn('[quiz generator]', failures.length, 'of', results.length, 'batches failed', failures[0].reason);
  }

  const seen = new Set<string>();
  const questions = results
    .flatMap((r) => (r.status === 'fulfilled' ? r.value : []))
    .filter((q) => {
      const key = q.question.toLowerCase().replace(/\s+/g, ' ');
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    // Easiest first across the whole quiz; sort is stable, so the plan's order holds within a level.
    .sort((a, b) => DIFFICULTY_RANK[a.difficulty] - DIFFICULTY_RANK[b.difficulty]);

  if (questions.length === 0) {
    throw new AIServiceError("The quiz couldn't be generated. Please try again.", 502);
  }
  return questions.slice(0, count);
}

async function generateBatch(
  section: QuizSection,
  module: QuizModule,
  slots: Slot[],
  part: number,
  parts: number
): Promise<QuizQuestion[]> {
  const raw = await requestStructuredOutput<{ questions: RawQuestion[] }>({
    service: 'quiz generator',
    instructions: SYSTEM_PROMPT,
    input: [
      { role: 'user', content: [{ type: 'input_text', text: buildUserPrompt(section, module, slots, part, parts) }] },
    ],
    schemaName: 'math_quiz',
    schema: QUIZ_SCHEMA,
    timeoutMs: REQUEST_TIMEOUT_MS,
    messages: {
      failed: "The quiz couldn't be generated. Please try again.",
      incomplete: "The quiz couldn't be finished. Please try again.",
      refusal: "A quiz couldn't be written for this module. Please try another.",
    },
  });

  const all = raw.questions ?? [];
  const questions = all.map(toQuizQuestion).filter((q): q is QuizQuestion => q !== null);
  if (questions.length < all.length) {
    console.warn('[quiz generator] dropped', all.length - questions.length, 'malformed questions');
  }
  return questions;
}

/** Validates one generated question and shuffles its options. Returns null if it's unusable. */
function toQuizQuestion(q: RawQuestion): QuizQuestion | null {
  const correct = q.correctAnswer?.trim();
  const distractors = [...new Set((q.distractors ?? []).map((d) => d.trim()))].filter((d) => d && d !== correct);
  if (!q.question?.trim() || !correct || distractors.length < CHOICES_PER_QUESTION - 1) return null;

  const choices = shuffle([correct, ...distractors.slice(0, CHOICES_PER_QUESTION - 1)]);
  return {
    question: q.question.trim(),
    subtopic: q.subtopic.trim(),
    difficulty: q.difficulty,
    choices,
    correctIndex: choices.indexOf(correct),
    explanation: q.explanation.trim(),
  };
}

function shuffle<T>(items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
