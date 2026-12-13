import Ionicons from '@expo/vector-icons/Ionicons';
import { usePreventRemove } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import { router, Stack, useLocalSearchParams, useNavigation } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { QuestionCard } from '@/components/quiz/question-card';
import { QuizResults, type ReviewFilter } from '@/components/quiz/quiz-results';
import { QuizReview } from '@/components/quiz/quiz-review';
import { Button, Card, ProgressBar } from '@/components/ui/primitives';
import { AppText } from '@/components/ui/text';
import { findQuizModule } from '@/constants/quiz-modules';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { confirmDestructive } from '@/lib/dialogs';
import { useProgressiveQuiz } from '@/lib/quiz-client';
import { DEFAULT_QUIZ_LENGTH, isQuizLength, type QuizFeedbackMode } from '@/types/quiz';

const LOADING_MESSAGES = ['Picking topics from the syllabus…', 'Writing your first questions…', 'Checking the answers…'];

export default function QuizRunScreen() {
  const { colors } = useTheme();
  const navigation = useNavigation();
  const params = useLocalSearchParams<{ moduleId: string; count?: string; feedback?: string }>();
  const match = findQuizModule(params.moduleId ?? '');
  const parsedCount = Number(params.count);
  const count = isQuizLength(parsedCount) ? parsedCount : DEFAULT_QUIZ_LENGTH;
  const feedback: QuizFeedbackMode = params.feedback === 'end' ? 'end' : 'instant';

  const [attempt, setAttempt] = useState(0);
  const quiz = useProgressiveQuiz(match?.module.id, count, attempt);
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const [index, setIndex] = useState(0);
  const [finished, setFinished] = useState(false);
  const [review, setReview] = useState<ReviewFilter | null>(null);
  const scrollRef = useRef<ScrollView>(null);

  function restart() {
    setAnswers([]);
    setIndex(0);
    setFinished(false);
    setReview(null);
    setAttempt((n) => n + 1);
  }

  // Start each question (and the results) at the top.
  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [index, finished]);

  // Ask before throwing away a quiz in progress.
  const inProgress = quiz.status === 'ready' && !finished && answers.some((a) => a != null);
  usePreventRemove(inProgress, ({ data }) => {
    confirmDestructive('Leave this quiz?', "Your answers so far won't be saved.", 'Leave').then((ok) => {
      if (ok) navigation.dispatch(data.action);
    });
  });
  // While reviewing, the header's back button returns to the results instead of leaving.
  usePreventRemove(review !== null, () => setReview(null));

  const header = <Stack.Screen options={{ title: review ? 'Review answers' : (match?.module.name ?? 'Quiz') }} />;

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

  if (quiz.status === 'loading') {
    return (
      <Centered>
        {header}
        <LoadingCard count={count} moduleName={module.name} />
      </Centered>
    );
  }

  if (quiz.status === 'error') {
    return (
      <Centered>
        {header}
        <Card style={styles.messageCard}>
          <Ionicons name="cloud-offline-outline" size={32} color={colors.danger} />
          <AppText variant="heading">Couldn&apos;t write your quiz</AppText>
          <AppText variant="body" muted style={styles.center}>
            {quiz.error}
          </AppText>
          <View style={styles.actionsRow}>
            <Button label="Try again" icon="refresh" onPress={restart} style={styles.flex} />
          </View>
        </Card>
      </Centered>
    );
  }

  const { questions, total, writing } = quiz;
  const answerAt = (i: number) => answers[i] ?? null;

  // ---- Results and page-by-page review ----
  if (finished) {
    if (review) {
      const indexes = questions
        .map((_, i) => i)
        .filter((i) => review === 'all' || answerAt(i) !== questions[i].correctIndex);
      return (
        <SafeAreaView edges={['bottom']} style={[styles.flex, { backgroundColor: colors.background }]}>
          {header}
          <QuizReview
            key={review}
            questions={questions}
            answers={questions.map((_, i) => answerAt(i))}
            indexes={indexes}
            accent={section.color}
            onDone={() => setReview(null)}
          />
        </SafeAreaView>
      );
    }
    return (
      <SafeAreaView edges={['bottom']} style={[styles.flex, { backgroundColor: colors.background }]}>
        {header}
        <ScrollView ref={scrollRef} contentContainerStyle={styles.content}>
          <QuizResults
            moduleName={module.name}
            questions={questions}
            answers={questions.map((_, i) => answerAt(i))}
            accent={section.color}
            onReview={setReview}
            onNewQuiz={restart}
            onChangeModule={() => router.back()}
          />
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ---- Taking the quiz ----
  const question = questions[index];
  const waiting = !question; // this question is still being written
  const selected = answerAt(index);
  const revealed = feedback === 'instant' && selected !== null;
  const isLast = index >= total - 1 && !writing;
  const answeredCount = answers.filter((a) => a != null).length;
  const correctSoFar = questions.filter((q, i) => answerAt(i) === q.correctIndex).length;

  function choose(choice: number) {
    if (revealed || !question) return;
    setAnswers((prev) => {
      const next = [...prev];
      next[index] = choice;
      return next;
    });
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
          <ProgressBar value={(index + (selected !== null ? 1 : 0)) / Math.max(1, total)} color={section.color} />
          {writing ? (
            <View style={styles.writing}>
              <ActivityIndicator size="small" color={colors.textMuted} />
              <AppText variant="caption" muted>
                {questions.length} of {total} questions ready, writing the rest…
              </AppText>
            </View>
          ) : null}
        </View>

        {waiting && !writing ? (
          // A later batch failed even after a retry: finish with the questions we have.
          <Card style={styles.messageCard}>
            <Ionicons name="flag-outline" size={32} color={section.color} />
            <AppText variant="heading" style={styles.center}>
              That&apos;s all the questions for this quiz
            </AppText>
            <AppText variant="caption" muted style={styles.center}>
              A few questions couldn&apos;t be written, so this quiz is a little shorter.
            </AppText>
            <Button label="See results" icon="flag" onPress={() => setFinished(true)} />
          </Card>
        ) : waiting ? (
          <Card style={styles.messageCard}>
            <ActivityIndicator size="large" color={section.color} />
            <AppText variant="heading" style={styles.center}>
              Writing question {index + 1}…
            </AppText>
            <AppText variant="caption" muted style={styles.center}>
              It&apos;ll appear here in a few seconds.
            </AppText>
          </Card>
        ) : (
          <QuestionCard
            question={question}
            index={index}
            total={total}
            selected={selected}
            revealed={revealed}
            accent={section.color}
            onSelect={choose}
          />
        )}
      </ScrollView>

      <View style={[styles.footer, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
        {feedback === 'end' && index > 0 ? (
          <Button label="Back" variant="secondary" icon="chevron-back" onPress={() => setIndex((i) => i - 1)} />
        ) : null}
        <Button
          label={isLast ? (feedback === 'instant' ? 'See results' : 'Finish quiz') : 'Next question'}
          icon={isLast ? 'flag' : undefined}
          disabled={selected === null || waiting}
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
        Your {count}-question {moduleName} quiz starts as soon as the first questions are ready.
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
  writing: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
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
