import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';

import { Card, Tag } from '@/components/ui/primitives';
import { AppText } from '@/components/ui/text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme, withAlpha } from '@/hooks/use-theme';
import type { QuizQuestion } from '@/types/quiz';

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
const DIFFICULTY_LABEL = { easy: 'Easy', medium: 'Medium', hard: 'Hard' } as const;

type ChoiceState = 'idle' | 'selected' | 'correct' | 'incorrect' | 'dimmed';

type Props = {
  question: QuizQuestion;
  index: number;
  total: number;
  /** The user's chosen option, if any. */
  selected: number | null;
  /** Show the correct answer and the explanation. Options are locked once revealed. */
  revealed: boolean;
  accent: string;
  onSelect?: (choice: number) => void;
};

/** One multiple-choice question, before or after its answer is revealed. */
export function QuestionCard({ question, index, total, selected, revealed, accent, onSelect }: Props) {
  const { colors } = useTheme();
  const difficultyColor = { easy: colors.success, medium: colors.warning, hard: colors.danger }[question.difficulty];

  function stateOf(i: number): ChoiceState {
    if (revealed) {
      if (i === question.correctIndex) return 'correct';
      if (i === selected) return 'incorrect';
      return 'dimmed';
    }
    return i === selected ? 'selected' : 'idle';
  }

  return (
    <View style={styles.container}>
      <Card style={styles.questionCard}>
        <View style={styles.meta}>
          <AppText variant="label" muted style={styles.flex}>
            Question {index + 1} of {total}
          </AppText>
          <Tag label={DIFFICULTY_LABEL[question.difficulty] ?? question.difficulty} color={difficultyColor} />
        </View>
        {question.subtopic ? <Tag label={question.subtopic} color={accent} /> : null}
        <AppText variant="body" style={styles.questionText} selectable>
          {question.question}
        </AppText>
      </Card>

      <View accessibilityRole="radiogroup" style={styles.choices}>
        {question.choices.map((choice, i) => (
          <ChoiceOption
            key={i}
            letter={LETTERS[i] ?? String(i + 1)}
            text={choice}
            state={stateOf(i)}
            disabled={revealed || !onSelect}
            onPress={() => onSelect?.(i)}
          />
        ))}
      </View>

      {revealed ? <Feedback question={question} selected={selected} /> : null}
    </View>
  );
}

function ChoiceOption({
  letter,
  text,
  state,
  disabled,
  onPress,
}: {
  letter: string;
  text: string;
  state: ChoiceState;
  disabled: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();

  const tone = {
    idle: { border: colors.border, bg: colors.surface, badge: colors.surfaceAlt, badgeText: colors.text },
    selected: {
      border: colors.primary,
      bg: withAlpha(colors.primary, 0.08),
      badge: colors.primary,
      badgeText: colors.onPrimary,
    },
    correct: { border: colors.success, bg: colors.successSoft, badge: colors.success, badgeText: '#FFFFFF' },
    incorrect: { border: colors.danger, bg: colors.dangerSoft, badge: colors.danger, badgeText: '#FFFFFF' },
    dimmed: { border: colors.border, bg: colors.surface, badge: colors.surfaceAlt, badgeText: colors.textMuted },
  }[state];

  const icon = state === 'correct' ? 'checkmark-circle' : state === 'incorrect' ? 'close-circle' : null;
  const stateLabel = state === 'correct' ? ', correct answer' : state === 'incorrect' ? ', your answer, incorrect' : '';

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="radio"
      accessibilityLabel={`Option ${letter}: ${text}${stateLabel}`}
      accessibilityState={{ checked: state === 'selected' || state === 'incorrect', disabled }}
      style={({ pressed }) => [
        styles.choice,
        { borderColor: tone.border, backgroundColor: tone.bg },
        state === 'dimmed' && styles.dimmed,
        pressed && styles.pressed,
      ]}>
      <View style={[styles.letter, { backgroundColor: tone.badge }]}>
        <AppText variant="caption" style={styles.bold} color={tone.badgeText}>
          {letter}
        </AppText>
      </View>
      <AppText variant="body" style={styles.choiceText} selectable={disabled}>
        {text}
      </AppText>
      {icon ? <Ionicons name={icon} size={22} color={tone.border} /> : null}
    </Pressable>
  );
}

function Feedback({ question, selected }: { question: QuizQuestion; selected: number | null }) {
  const { colors } = useTheme();
  const correct = selected === question.correctIndex;
  const answered = selected !== null;
  const color = correct ? colors.success : answered ? colors.danger : colors.warning;
  const title = correct
    ? 'Correct!'
    : answered
      ? `Not quite. The answer is ${LETTERS[question.correctIndex]}.`
      : `Not answered. The answer is ${LETTERS[question.correctIndex]}.`;

  return (
    <View
      accessibilityLiveRegion="polite"
      style={[styles.feedback, { backgroundColor: correct ? colors.successSoft : colors.surface, borderColor: color }]}>
      <View style={styles.feedbackTitle}>
        <Ionicons name={correct ? 'checkmark-circle' : 'information-circle'} size={20} color={color} />
        <AppText variant="subheading" color={color} style={styles.flex}>
          {title}
        </AppText>
      </View>
      <AppText variant="body" selectable>
        {question.explanation}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: Spacing.md },
  flex: { flex: 1 },
  bold: { fontWeight: '700' },
  questionCard: { gap: Spacing.md },
  meta: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  questionText: { fontSize: 17, lineHeight: 25, fontWeight: '500' },
  choices: { gap: Spacing.sm },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: 56,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1.5,
  },
  dimmed: { opacity: 0.6 },
  pressed: { opacity: 0.75 },
  letter: {
    width: 28,
    height: 28,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  choiceText: { flex: 1, fontSize: 16, lineHeight: 23 },
  feedback: { gap: Spacing.sm, padding: Spacing.lg, borderRadius: Radius.lg, borderWidth: 1.5 },
  feedbackTitle: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
});
