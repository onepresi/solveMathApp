import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LessonContent } from '@/components/lesson/lesson-content';
import { Button, Card } from '@/components/ui/primitives';
import { AppText } from '@/components/ui/text';
import { findQuizModule } from '@/constants/quiz-modules';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { getCachedLesson, lessonKey, loadLesson, markLessonOpened } from '@/lib/lesson-client';
import type { LessonCore, LessonPractice, LessonTopicRequest } from '@/types/lesson';

const LOADING_MESSAGES = ['Planning your lesson…', 'Writing the key ideas…', 'Checking the details…'];

function errorText(e: unknown) {
  return e instanceof Error && e.message ? e.message : 'Something went wrong. Please try again.';
}

/** One lesson: a module subtopic (moduleId + subtopic) or a saved concept (concept). */
export default function LessonScreen() {
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ moduleId?: string; subtopic?: string; concept?: string }>();
  const match = params.moduleId ? findQuizModule(params.moduleId) : null;
  const request: LessonTopicRequest | null = params.concept
    ? { concept: params.concept }
    : match && params.subtopic && match.module.syllabus.includes(params.subtopic)
      ? { moduleId: match.module.id, subtopic: params.subtopic }
      : null;
  const key = request ? lessonKey(request) : null;

  // Next lesson in the module, if this is a module lesson.
  const syllabus = match?.module.syllabus ?? [];
  const nextSubtopic = params.subtopic ? syllabus[syllabus.indexOf(params.subtopic) + 1] : undefined;
  const nextRequest: LessonTopicRequest | null =
    match && nextSubtopic ? { moduleId: match.module.id, subtopic: nextSubtopic } : null;

  const [attempt, setAttempt] = useState(0);
  const [core, setCore] = useState<LessonCore | null>(() => (request ? (getCachedLesson(request).core ?? null) : null));
  const [practice, setPractice] = useState<LessonPractice | null>(() =>
    request ? (getCachedLesson(request).practice ?? null) : null
  );
  const [coreError, setCoreError] = useState<string | null>(null);
  const [practiceError, setPracticeError] = useState<string | null>(null);

  useEffect(() => {
    if (!request) return;
    let active = true;
    const cached = getCachedLesson(request);
    setCore(cached.core ?? null);
    setPractice(cached.practice ?? null);
    setCoreError(null);
    setPracticeError(null);

    // Both halves are written at the same time; each shows as soon as it arrives.
    const parts = loadLesson(request);
    parts.core
      .then((c) => {
        if (!active) return;
        setCore(c);
        markLessonOpened(request);
      })
      .catch((e: unknown) => active && setCoreError(errorText(e)));
    parts.practice.then((p) => active && setPractice(p)).catch((e: unknown) => active && setPracticeError(errorText(e)));
    return () => {
      active = false;
    };
    // `key` identifies the request; the object itself is rebuilt every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt]);

  // Once the student is halfway through, start writing the next lesson so it opens instantly.
  const prefetchedFor = useRef<string | null>(null);
  function onScroll(e: NativeSyntheticEvent<NativeScrollEvent>) {
    if (!nextRequest || !core || prefetchedFor.current === key) return;
    const { contentOffset, layoutMeasurement, contentSize } = e.nativeEvent;
    if (contentOffset.y + layoutMeasurement.height < contentSize.height * 0.5) return;
    prefetchedFor.current = key;
    const next = loadLesson(nextRequest);
    next.core.catch(() => {}); // a failed prefetch just means the next lesson loads normally
    next.practice.catch(() => {});
  }

  const accent = match?.section.color ?? colors.primary;
  const title = params.concept ? 'Lesson' : (params.subtopic ?? 'Lesson');
  const header = <Stack.Screen options={{ title }} />;

  if (!request) {
    return (
      <View style={[styles.centered, { backgroundColor: colors.background }]}>
        {header}
        <Ionicons name="school-outline" size={40} color={colors.textMuted} />
        <AppText variant="heading">Lesson not found</AppText>
        <Button label="Back to Learn" onPress={() => router.back()} />
      </View>
    );
  }

  return (
    <SafeAreaView edges={['bottom']} style={[styles.flex, { backgroundColor: colors.background }]}>
      {header}
      {/* Keyed so moving to the next lesson starts at the top. */}
      <ScrollView key={key} contentContainerStyle={styles.content} onScroll={onScroll} scrollEventThrottle={250}>
        {!core && !coreError ? <LoadingCard topic={params.concept ?? params.subtopic ?? ''} /> : null}

        {!core && coreError ? (
          <Card style={styles.messageCard}>
            <Ionicons name="cloud-offline-outline" size={32} color={colors.danger} />
            <AppText variant="heading">Couldn&apos;t write this lesson</AppText>
            <AppText variant="body" muted style={styles.center}>
              {coreError}
            </AppText>
            <View style={styles.actionsRow}>
              <Button label="Try again" icon="refresh" onPress={() => setAttempt((n) => n + 1)} style={styles.flex} />
            </View>
          </Card>
        ) : null}

        {core ? (
          <>
            <LessonContent
              key={key}
              core={core}
              practice={practice}
              practiceError={practiceError}
              onRetryPractice={() => setAttempt((n) => n + 1)}
              accent={accent}
              eyebrow={match?.module.name}
            />

            {practice ? (
              <>
                <View style={styles.footer}>
                  {nextRequest && nextSubtopic ? (
                    <Button
                      label={`Next: ${nextSubtopic}`}
                      icon="arrow-forward"
                      onPress={() =>
                        router.replace({
                          pathname: '/lesson',
                          params: { moduleId: match!.module.id, subtopic: nextSubtopic },
                        })
                      }
                    />
                  ) : null}
                  {match ? (
                    <Button
                      label={`Quiz me on ${match.module.name}`}
                      icon="trophy-outline"
                      variant="secondary"
                      onPress={() =>
                        router.push({
                          pathname: '/quiz/[moduleId]',
                          params: { moduleId: match.module.id, count: '10', feedback: 'instant' },
                        })
                      }
                    />
                  ) : (
                    <Button label="Back to Learn" variant="secondary" onPress={() => router.back()} />
                  )}
                </View>

                <AppText variant="caption" muted style={styles.center}>
                  Lessons are written by AI and can occasionally contain mistakes.
                </AppText>
              </>
            ) : null}
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function LoadingCard({ topic }: { topic: string }) {
  const { colors } = useTheme();
  const [i, setI] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setI((n) => (n + 1) % LOADING_MESSAGES.length), 3000);
    return () => clearInterval(id);
  }, []);

  return (
    <Card style={styles.messageCard}>
      <ActivityIndicator size="large" color={colors.primary} />
      <AppText variant="heading" style={styles.center}>
        {LOADING_MESSAGES[i]}
      </AppText>
      <AppText variant="caption" muted style={styles.center}>
        Writing your lesson on {topic}. It appears in a few seconds, and the examples follow.
      </AppText>
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.md, padding: Spacing.xxl },
  content: {
    padding: Spacing.lg,
    paddingBottom: Spacing.xxl * 2,
    gap: Spacing.lg,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  messageCard: { alignItems: 'center', gap: Spacing.md, paddingVertical: Spacing.xxl },
  actionsRow: { flexDirection: 'row', alignSelf: 'stretch' },
  footer: { gap: Spacing.sm },
});
