import { findQuizModule } from '@/constants/quiz-modules';
import { generateLessonPart, type LessonTopic } from '@/server/lesson-generator';
import { AIServiceError } from '@/server/openai';
import { MAX_CONCEPT_LENGTH, type LessonErrorBody } from '@/types/lesson';

function error(message: string, status: number) {
  return Response.json({ error: message } satisfies LessonErrorBody, { status });
}

/** POST /api/lesson  { moduleId, subtopic, part } or { concept, part } → LessonCore | LessonPractice */
export async function POST(request: Request) {
  let body: { moduleId?: unknown; subtopic?: unknown; concept?: unknown; part?: unknown };
  try {
    body = await request.json();
  } catch {
    return error('Request body must be JSON.', 400);
  }

  if (body.part !== 'core' && body.part !== 'practice') return error('Unknown lesson part.', 400);
  const part = body.part;

  let topic: LessonTopic;
  if (typeof body.concept === 'string') {
    const concept = body.concept.trim();
    if (concept.length < 2) return error('Choose a topic for the lesson.', 400);
    if (concept.length > MAX_CONCEPT_LENGTH) return error('Choose a shorter topic.', 400);
    topic = { kind: 'concept', concept };
  } else {
    // Module lessons are limited to the catalog's syllabus, so clients can't send arbitrary prompts.
    const match = typeof body.moduleId === 'string' ? findQuizModule(body.moduleId) : null;
    if (!match) return error('Unknown module.', 400);
    if (typeof body.subtopic !== 'string' || !match.module.syllabus.includes(body.subtopic)) {
      return error('Unknown lesson.', 400);
    }
    topic = { kind: 'module', section: match.section, module: match.module, subtopic: body.subtopic };
  }

  try {
    return Response.json(await generateLessonPart(topic, part));
  } catch (e) {
    if (e instanceof AIServiceError) return error(e.message, e.status);
    if (e instanceof Error && e.name === 'TimeoutError') {
      return error('Writing the lesson took too long. Please try again.', 504);
    }
    console.error('[lesson] unexpected error', e);
    return error('Something went wrong while writing your lesson. Please try again.', 500);
  }
}
