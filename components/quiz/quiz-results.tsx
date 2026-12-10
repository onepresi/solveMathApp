import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { QuestionCard } from '@/components/quiz/question-card';
import { Button, Card, Chip, ProgressBar, Tag } from '@/components/ui/primitives';
import { AppText } from '@/components/ui/text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { QuizQuestion } from '@/types/quiz';

type Props = {
  moduleName: string;
  questions: QuizQuestion[];
  answers: (number | null)[];
  accent: string;
  onNewQuiz: () => void;
  onChangeModule: () => void;
};

function verdict(pct: number) {
  if (pct >= 90) return 'Excellent work!';
  if (pct >= 70) return 'Great job!';
  if (pct >= 50) return 'Good effort. Review the ones you missed.';
  return 'Keep practising. The explanations below will help.';
}

/** Final score, subtopics to revisit, and a review of every question. */
export function QuizResults({ moduleName, questions, answers, accent, onNewQuiz, onChangeModule }: Props) {
  const { colors } = useTheme();
  const [filter, setFilter] = useState<'all' | 'missed'>('all');

  const isCorrect = (i: number) => answers[i] === questions[i].correctIndex;
  const correct = questions.filter((_, i) => isCorrect(i)).length;
  const total = questions.length;
  const pct = total > 0 ? Math.round((correct / total) * 100) : 0;
  const missed = questions.map((_, i) => i).filter((i) => !isCorrect(i));
  const reviewSubtopics = [...new Set(missed.map((i) => questions[i].subtopic).filter(Boolean))];
  const shown = filter === 'missed' ? missed : questions.map((_, i) => i);
  const scoreColor = pct >= 70 ? colors.success : pct >= 50 ? colors.warning : colors.danger;

  return (
    <View style={styles.container}>
      <Card style={styles.summary}>
        <AppText variant="label" muted>
          {moduleName}
        </AppText>
        <View accessible accessibilityLabel={`Score: ${correct} out of ${total}, ${pct} percent`} style={styles.score}>
          <AppText style={styles.scoreValue} color={scoreColor}>
            {correct}/{total}
          </AppText>
          <AppText variant="heading" muted>
            {pct}%
          </AppText>
        </View>
        <ProgressBar value={total > 0 ? correct / total : 0} color={scoreColor} height={8} />
        <AppText variant="body">{verdict(pct)}</AppText>

        {reviewSubtopics.length > 0 ? (
          <View style={styles.review}>
            <AppText variant="label" muted>
              Worth revisiting
            </AppText>
            <View style={styles.tags}>
              {reviewSubtopics.map((t) => (
                <Tag key={t} label={t} color={accent} />
              ))}
            </View>
          </View>
        ) : null}

        <View style={styles.actions}>
          <Button label="New quiz" icon="refresh" onPress={onNewQuiz} />
          <Button label="Choose another module" variant="secondary" onPress={onChangeModule} />
        </View>
      </Card>

      <View style={styles.reviewHeader}>
        <AppText variant="heading" style={styles.flex}>
          Review answers
        </AppText>
        <Chip label="All" selected={filter === 'all'} onPress={() => setFilter('all')} />
        <Chip
          label={`Missed (${missed.length})`}
          selected={filter === 'missed'}
          onPress={() => setFilter('missed')}
        />
      </View>

      {shown.length === 0 ? (
        <AppText variant="body" muted style={styles.center}>
          Nothing missed. Every answer was right!
        </AppText>
      ) : (
        shown.map((i) => (
          <QuestionCard
            key={i}
            question={questions[i]}
            index={i}
            total={total}
            selected={answers[i] ?? null}
            revealed
            accent={accent}
          />
        ))
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: Spacing.xl },
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  summary: { gap: Spacing.md },
  score: { flexDirection: 'row', alignItems: 'baseline', gap: Spacing.md },
  scoreValue: { fontSize: 44, lineHeight: 52, fontWeight: '800', letterSpacing: -1 },
  review: { gap: Spacing.sm },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  actions: { gap: Spacing.sm, marginTop: Spacing.xs },
  reviewHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginBottom: -Spacing.sm },
});
