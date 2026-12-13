import { useSyncExternalStore } from 'react';

import { postJson } from '@/lib/api-client';
import type {
  LessonCore,
  LessonPart,
  LessonPractice,
  LessonRequestBody,
  LessonTopicRequest,
} from '@/types/lesson';

/**
 * Lessons are written in two halves at the same time (see server/lesson-generator.ts):
 * the explanation ("core") shows as soon as it arrives, while the examples and
 * checks ("practice") are still being written.
 *
 * Each half is cached for the session, and requests in flight are shared, so a
 * prefetched lesson opens instantly and a retry only re-fetches what failed.
 * Nothing is kept between sessions.
 */

type Parts = { core: LessonCore; practice: LessonPractice };

const done = new Map<string, Partial<Parts>>();
const inflight = new Map<string, Promise<unknown>>();

export function lessonKey(req: LessonTopicRequest) {
  return 'concept' in req ? `concept:${req.concept.trim().toLowerCase()}` : `module:${req.moduleId}:${req.subtopic}`;
}

function topicOf(req: LessonTopicRequest): LessonTopicRequest {
  return 'concept' in req ? { concept: req.concept } : { moduleId: req.moduleId, subtopic: req.subtopic };
}

function loadPart<P extends LessonPart>(req: LessonTopicRequest, part: P): Promise<Parts[P]> {
  const key = lessonKey(req);
  const cached = done.get(key)?.[part];
  if (cached) return Promise.resolve(cached as Parts[P]);

  const flightKey = `${key}#${part}`;
  const existing = inflight.get(flightKey);
  if (existing) return existing as Promise<Parts[P]>;

  const body: LessonRequestBody = { ...topicOf(req), part };
  const promise = postJson<Parts[P]>('/api/lesson', body, { service: 'lesson writer' })
    .then((data) => {
      if (part === 'core' && !(data as LessonCore).sections?.length) {
        throw new Error('The lesson came back empty. Please try again.');
      }
      done.set(key, { ...done.get(key), [part]: data });
      return data;
    })
    .finally(() => inflight.delete(flightKey));
  inflight.set(flightKey, promise);
  return promise;
}

/** Starts (or reuses) both halves of a lesson. Also used to prefetch the next lesson. */
export function loadLesson(req: LessonTopicRequest) {
  return { core: loadPart(req, 'core'), practice: loadPart(req, 'practice') };
}

/** Whatever is already written for this lesson, for an instant first render. */
export function getCachedLesson(req: LessonTopicRequest): Partial<Parts> {
  return done.get(lessonKey(req)) ?? {};
}

// ---------------------------------------------------------------------------
// Lessons the student has opened this session (for ticks on the module page)
// ---------------------------------------------------------------------------

/** Replaced (never mutated) on every change, so React sees a new snapshot. */
let openedKeys: ReadonlySet<string> = new Set();
const listeners = new Set<() => void>();

export function markLessonOpened(req: LessonTopicRequest) {
  const key = lessonKey(req);
  if (openedKeys.has(key)) return;
  openedKeys = new Set([...openedKeys, key]);
  listeners.forEach((l) => l());
}

/** Keys of lessons opened this session (see lessonKey). Re-renders when one is added. */
export function useOpenedLessons() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => openedKeys,
    () => openedKeys
  );
}
