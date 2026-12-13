/**
 * SERVER ONLY. Imported exclusively by app/api/lesson+api.ts.
 * Writes a short lesson in two halves that run in parallel: the explanation
 * ("core") and the worked examples, mistakes, checks, and recap ("practice").
 */
import type { QuizModule, QuizSection } from '@/constants/quiz-modules';
import { MCQ_ITEM_SCHEMA, toQuizQuestions, UNICODE_MATH_RULES, type RawMcq } from '@/server/mcq';
import { requestStructuredOutput } from '@/server/openai';
import type { LessonCore, LessonPart, LessonPractice } from '@/types/lesson';

const REQUEST_TIMEOUT_MS = 150_000;

const BASE_PROMPT = `You are an experienced, encouraging university mathematics lecturer writing a short lesson for an undergraduate student studying on their phone. The whole lesson should take about 10 minutes to read and work through.

Accuracy is the top priority. Check every formula, example, and answer key independently before writing it. Pitch rigour at the level of the named module: computational modules focus on method and intuition, proof-based modules state results precisely and show the shape of the argument.

The lesson is written in two halves at the same time by different writers, so write only the half you are asked for, and use standard notation so both halves read as one lesson.

${UNICODE_MATH_RULES}`;

const CORE_PROMPT = `${BASE_PROMPT}

You are writing the EXPLANATION half:
- "title": the topic, e.g. "Integration by parts".
- "summary": one or two sentences on what the student will be able to do afterwards.
- "prerequisites": 1–4 short items the student should already know (may be empty).
- "sections": 3–5 sections that build the idea step by step: intuition first, then the precise definition or theorem (with its hypotheses), then how to use it and when not to. Headings are short and unnumbered. Each "body" is 1–3 short paragraphs separated by a blank line. Put the key formula, definition, or theorem statement for the section in "formula" (one per line), or null if there isn't one.
Do not include worked examples, practice questions, or a recap: the other half covers those.`;

const PRACTICE_PROMPT = `${BASE_PROMPT}

You are writing the PRACTICE half; the other half explains the ideas:
- "examples": exactly 2 worked examples, the second harder than the first. Each step has a plain-language "explanation" of why the step is taken and the "work" (one expression or equation per line). Keep "answer" short.
- "commonMistakes": 3–4 specific mistakes students make on this topic and how to avoid them.
- "checks": exactly 3 multiple-choice questions testing understanding of this topic, easy to hard. Exactly one correct answer and three plausible distractors based on real mistakes. Never use "all/none of the above" or refer to options by letter or position (options are shuffled). The explanation shows the key working in 2–4 sentences. Use the lesson's topic as "subtopic".
- "recap": one short paragraph summarising the essentials of the topic.`;

const CORE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['title', 'summary', 'prerequisites', 'sections'],
  properties: {
    title: { type: 'string' },
    summary: { type: 'string' },
    prerequisites: { type: 'array', items: { type: 'string' } },
    sections: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['heading', 'body', 'formula'],
        properties: {
          heading: { type: 'string' },
          body: { type: 'string' },
          formula: { type: ['string', 'null'] },
        },
      },
    },
  },
} as const;

const PRACTICE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['examples', 'commonMistakes', 'checks', 'recap'],
  properties: {
    examples: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['problem', 'steps', 'answer'],
        properties: {
          problem: { type: 'string' },
          steps: {
            type: 'array',
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['explanation', 'work'],
              properties: { explanation: { type: 'string' }, work: { type: 'string' } },
            },
          },
          answer: { type: 'string' },
        },
      },
    },
    commonMistakes: { type: 'array', items: { type: 'string' } },
    checks: { type: 'array', items: MCQ_ITEM_SCHEMA },
    recap: { type: 'string' },
  },
} as const;

export type LessonTopic =
  | { kind: 'module'; section: QuizSection; module: QuizModule; subtopic: string }
  | { kind: 'concept'; concept: string };

function userPrompt(topic: LessonTopic) {
  if (topic.kind === 'module') {
    const { section, module, subtopic } = topic;
    return `The lesson is "${subtopic}" in the undergraduate module "${module.name}" (${section.name}, typically taken in year ${module.year}): ${module.summary}.

For context, the module's other lessons are: ${module.syllabus.filter((s) => s !== subtopic).join('; ')}. Stay focused on "${subtopic}" and refer to the others only where it helps.`;
  }
  return `The lesson is on the following concept, which came from a math problem the student saved. Pitch it at an introductory undergraduate level unless the concept is clearly more basic or more advanced.

<concept>
${topic.concept}
</concept>`;
}

const MESSAGES = {
  failed: "The lesson couldn't be written. Please try again.",
  incomplete: "The lesson couldn't be finished. Please try again.",
  refusal: "A lesson couldn't be written on this topic. Please try another.",
};

export async function generateLessonPart(topic: LessonTopic, part: LessonPart): Promise<LessonCore | LessonPractice> {
  const common = {
    service: 'lesson writer',
    input: [{ role: 'user', content: [{ type: 'input_text', text: userPrompt(topic) }] }],
    timeoutMs: REQUEST_TIMEOUT_MS,
    // Low effort finishes lessons sooner; content stayed correct in testing.
    effort: process.env.OPENAI_LESSON_REASONING_EFFORT || 'low',
    messages: MESSAGES,
  };

  if (part === 'core') {
    return requestStructuredOutput<LessonCore>({
      ...common,
      instructions: CORE_PROMPT,
      schemaName: 'math_lesson_core',
      schema: CORE_SCHEMA,
    });
  }

  const raw = await requestStructuredOutput<Omit<LessonPractice, 'checks'> & { checks: RawMcq[] }>({
    ...common,
    instructions: PRACTICE_PROMPT,
    schemaName: 'math_lesson_practice',
    schema: PRACTICE_SCHEMA,
  });
  return { ...raw, checks: toQuizQuestions(raw.checks, '[lesson writer]') };
}
