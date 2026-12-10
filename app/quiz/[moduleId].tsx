import Ionicons from '@expo/vector-icons/Ionicons';
import { usePreventRemove } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import { router, Stack, useLocalSearchParams, useNavigation } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { QuestionCard } from '@/components/quiz/question-card';
import { QuizResults } from '@/components/quiz/quiz-results';
import { Button, Card, ProgressBar } from '@/components/ui/primitives';
import { AppText } from '@/components/ui/text';
import { findQuizModule } from '@/constants/quiz-modules';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { confirmDestructive } from '@/lib/dialogs';
import { fetchQuiz } from '@/lib/quiz-client';
import { DEFAULT_QUIZ_LENGTH, isQuizLength, type QuizFeedbackMode, type QuizQuestion } from '@/types/quiz';

type Load = { phase: 'loading' } | { phase: 'error'; message: string } | { phase: 'ready'; questions: QuizQuestion[] };

const LOADING_MESSAGES = [
  'Picking topics from the syllabus…',
  'Writing your questions…',
  'Working out every answer…',
  'Checking the answer key…',
  'Shuffling the options…',
];

export default function QuizRunScreen() {
  const { colors } = useTheme();
  const navigation = useNavigation();
  const params = useLocalSearchParams<{ moduleId: string; count?: string; feedback?: string }>();
  const match = findQuizModule(params.moduleId ?? '');
  const parsedCount = Number(params.count);
  const count = isQuizLength(parsedCount) ? parsedCount : DEFAULT_QUIZ_LENGTH;
  const feedback: QuizFeedbackMode = params.feedback === 'end' ? 'end' : 'instant';

  const [load, setLoad] = useState<Load>({ phase: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const [index, setIndex] = useState(0);
  const [finished, setFinished] = useState(false);
  const scrollRef = useRef<ScrollView>(null);

  const moduleId = match?.module.id;
  useEffect(() => {
    if (!moduleId) return;
    const controller = new AbortController();
    setLoad({ phase: 'loading' });
    fetchQuiz(moduleId, count, controller.signal)
      .then((questions) => {
        setAnswers(questions.map(() => null));
        setIndex(0);
        setFinished(false);
        setLoad({ phase: 'ready', questions });
      })
      .catch((e: unknown) => {
        if (controller.signal.aborted) return;
        setLoad({
          phase: 'error',
          message: e instanceof Error && e.message ? e.message : 'Something went wrong. Please try again.',
        });
      });
    return () => controller.abort();
  }, [moduleId, count, attempt]);

  // Start each question (and the results) at the top.
  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [index, finished]);

  // Ask before throwing away a quiz in progress.
  const inProgress = load.phase === 'ready' && !finished && answers.some((a) => a !== null);
  usePreventRemove(inProgress, ({ data }) => {
    confirmDestructive('Leave this quiz?', "Your answers so far won't be saved.", 'Leave').then((ok) => {
      if (ok) navigation.dispatch(data.action);
    });
  });

  const header = <Stack.Screen options={{ title: match?.module.name ?? 'Quiz' }} />;

  if (!match) {
    return (
      <Centered>
        {header}
        <Ionicons name="help-circle-outline" size={40} color={colors.textMuted} />
        <AppText variant="heading">Module not found</AppText>
        <Button label="Back to modules" onPress={() => router.back()} />
      </Centered>
    );
  }

  const { module, section } = match;

  if (load.phase === 'loading') {
    return (
      <Centered>
        {header}
        <LoadingCard count={count} moduleName={module.name} />
      </Centered>
    );
  }

  if (load.phase === 'error') {
    return (
      <Centered>
        {header}
        <Card style={styles.messageCard}>
          <Ionicons name="cloud-offline-outline" size={32} color={colors.danger} />
          <AppText variant="heading">Couldn&apos;t write your quiz</AppText>
          <AppText variant="body" muted style={styles.center}>
            {load.message}
          </AppText>
          <View style={styles.actionsRow}>
            <Button label="Try again" icon="refresh" onPress={() => setAttempt((n) => n + 1)} style={styles.flex} />
          </View>
        </Card>
      </Centered>
    );
  }

  const { questions } = load;
  const total = questions.length;
  const question = questions[index];
  const selected = answers[index] ?? null;
  const revealed = feedback === 'instant' && selected !== null;
  const isLast = index === total - 1;
  const answeredCount = answers.filter((a) => a !== null).length;
  const correctSoFar = answers.filter((a, i) => a !== null && a === questions[i].correctIndex).length;

  function choose(choice: number) {
    if (revealed) return;
    setAnswers((prev) => prev.map((a, i) => (i === index ? choice : a)));
    if (feedback === 'instant' && process.env.EXPO_OS !== 'web') {
      Haptics.notificationAsync(
        choice === question.correctIndex
          ? Haptics.NotificationFeedbackType.Success
          : Haptics.NotificationFeedbackType.Error
      ).catch(() => {});
    }
  }

  function next() {
    if (isLast) setFinished(true);
    else setIndex((i) => i + 1);
  }

  if (finished) {
    return (
      <SafeAreaView edges={['bottom']} style={[styles.flex, { backgroundColor: colors.background }]}>
        {header}
        <ScrollView ref={scrollRef} contentContainerStyle={styles.content}>
          <QuizResults
            moduleName={module.name}
            questions={questions}
            answers={answers}
            accent={section.color}
            onNewQuiz={() => setAttempt((n) => n + 1)}
            onChangeModule={() => router.back()}
          />
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['bottom']} style={[styles.flex, { backgroundColor: colors.background }]}>
      {header}
      <ScrollView ref={scrollRef} contentContainerStyle={styles.content}>
        <View style={styles.progress}>
          <View style={styles.progressText}>
            <AppText variant="caption" muted>
              {feedback === 'instant' ? 'Instant feedback' : 'Review at the end'}
            </AppText>
            <AppText variant="caption" muted>
              {feedback === 'instant' ? `${correctSoFar} correct` : `${answeredCount} of ${total} answered`}
            </AppText>
          </View>
          <ProgressBar value={(index + (selected !== null ? 1 : 0)) / total} color={section.color} />
        </View>

        <QuestionCard
          question={question}
          index={index}
          total={total}
          selected={selected}
          revealed={revealed}
          accent={section.color}
          onSelect={choose}
        />
      </ScrollView>

      <View style={[styles.footer, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
        {feedback === 'end' && index > 0 ? (
          <Button label="Back" variant="secondary" icon="chevron-back" onPress={() => setIndex((i) => i - 1)} />
        ) : null}
        <Button
          label={isLast ? (feedback === 'instant' ? 'See results' : 'Finish quiz') : 'Next question'}
          icon={isLast ? 'flag' : undefined}
          disabled={selected === null}
          onPress={next}
          style={styles.flex}
        />
      </View>
    </SafeAreaView>
  );
}

function LoadingCard({ count, moduleName }: { count: number; moduleName: string }) {
  const { colors } = useTheme();
  const [i, setI] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setI((n) => (n + 1) % LOADING_MESSAGES.length), 3500);
    return () => clearInterval(id);
  }, []);

  return (
    <Card style={styles.messageCard}>
      <ActivityIndicator size="large" color={colors.primary} />
      <AppText variant="heading" style={styles.center}>
        {LOADING_MESSAGES[i]}
      </AppText>
      <AppText variant="caption" muted style={styles.center}>
        Writing {count} {moduleName} questions. This can take a minute or two.
      </AppText>
    </Card>
  );
}

function Centered({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  return <View style={[styles.centered, { backgroundColor: colors.background }]}>{children}</View>;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  content: {
    padding: Spacing.lg,
    paddingBottom: Spacing.xxl,
    gap: Spacing.lg,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  progress: { gap: Spacing.sm },
  progressText: { flexDirection: 'row', justifyContent: 'space-between' },
  messageCard: { alignItems: 'center', gap: Spacing.md, paddingVertical: Spacing.xxl, alignSelf: 'stretch' },
  actionsRow: { flexDirection: 'row', alignSelf: 'stretch' },
  footer: {
    flexDirection: 'row',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
    padding: Spacing.xl,
  },
});
