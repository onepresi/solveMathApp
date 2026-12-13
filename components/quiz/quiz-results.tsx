import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button, Card, ProgressBar, Tag, type IconName } from '@/components/ui/primitives';
import { AppText } from '@/components/ui/text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { QuizQuestion } from '@/types/quiz';

export type ReviewFilter = 'all' | 'missed';

type Props = {
  moduleName: string;
  questions: QuizQuestion[];
  answers: (number | null)[];
  accent: string;
  onReview: (filter: ReviewFilter) => void;
  onNewQuiz: () => void;
  onChangeModule: () => void;
};

function verdict(pct: number) {
  if (pct >= 90) return 'Excellent work!';
  if (pct >= 70) return 'Great job!';
  if (pct >= 50) return 'Good effort. Review the ones you missed.';
  return 'Keep practising. The explanations will help.';
}

/** Final score, subtopics to revisit, and entry points to the page-by-page review. */
export function QuizResults({ moduleName, questions, answers, accent, onReview, onNewQuiz, onChangeModule }: Props) {
  const { colors } = useTheme();

  const isCorrect = (i: number) => answers[i] === questions[i].correctIndex;
  const correct = questions.filter((_, i) => isCorrect(i)).length;
  const total = questions.length;
  const missed = total - correct;
  const pct = total > 0 ? Math.round((correct / total) * 100) : 0;
  const reviewSubtopics = [
    ...new Set(questions.filter((_, i) => !isCorrect(i)).map((q) => q.subtopic).filter(Boolean)),
  ];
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
      </Card>

      {/* Review, one question per page */}
      <Card style={styles.menu}>
        <MenuRow
          icon="albums-outline"
          color={colors.primary}
          title="Review all answers"
          detail={`${total} ${total === 1 ? 'question' : 'questions'}, one at a time`}
          onPress={() => onReview('all')}
        />
        {missed > 0 ? (
          <>
            <View style={[styles.divider, { backgroundColor: colors.border }]} />
            <MenuRow
              icon="close-circle-outline"
              color={colors.danger}
              title="Review missed questions"
              detail={`${missed} to go over`}
              onPress={() => onReview('missed')}
            />
          </>
        ) : null}
      </Card>

      <View style={styles.actions}>
        <Button label="New quiz" icon="refresh" onPress={onNewQuiz} />
        <Button label="Choose another module" variant="secondary" onPress={onChangeModule} />
      </View>
    </View>
  );
}

function MenuRow({
  icon,
  color,
  title,
  detail,
  onPress,
}: {
  icon: IconName;
  color: string;
  title: string;
  detail: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={detail}
      style={({ pressed }) => [styles.menuRow, pressed && { backgroundColor: colors.surfaceAlt }]}>
      <Ionicons name={icon} size={22} color={color} />
      <View style={styles.flex}>
        <AppText variant="subheading">{title}</AppText>
        <AppText variant="caption" muted>
          {detail}
        </AppText>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { gap: Spacing.lg },
  flex: { flex: 1 },
  summary: { gap: Spacing.md },
  score: { flexDirection: 'row', alignItems: 'baseline', gap: Spacing.md },
  scoreValue: { fontSize: 44, lineHeight: 52, fontWeight: '800', letterSpacing: -1 },
  review: { gap: Spacing.sm },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  menu: { padding: 0, overflow: 'hidden' },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    minHeight: 60,
  },
  divider: { height: StyleSheet.hairlineWidth, marginLeft: Spacing.lg + 22 + Spacing.md },
  actions: { gap: Spacing.sm },
});
