import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';

import { Card, Chip, type IconName } from '@/components/ui/primitives';
import { AppText } from '@/components/ui/text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme, withAlpha } from '@/hooks/use-theme';
import { QUIZ_LENGTHS, type QuizFeedbackMode, type QuizLength } from '@/types/quiz';

const FEEDBACK_OPTIONS: { value: QuizFeedbackMode; icon: IconName; title: string; description: string }[] = [
  {
    value: 'instant',
    icon: 'flash-outline',
    title: 'Instant feedback',
    description: 'See if you got it right, with the working, after each question.',
  },
  {
    value: 'end',
    icon: 'flag-outline',
    title: 'Review at the end',
    description: 'Answer everything first, then see your score and every answer.',
  },
];

type Props = {
  count: QuizLength;
  feedback: QuizFeedbackMode;
  onCountChange: (count: QuizLength) => void;
  onFeedbackChange: (mode: QuizFeedbackMode) => void;
};

/** Number of questions and feedback mode, applied to whichever module the user starts. */
export function QuizSetupCard({ count, feedback, onCountChange, onFeedbackChange }: Props) {
  return (
    <Card style={styles.card}>
      <View style={styles.group}>
        <AppText variant="label" muted>
          Questions
        </AppText>
        <View style={styles.chips}>
          {QUIZ_LENGTHS.map((n) => (
            <Chip key={n} label={String(n)} selected={n === count} onPress={() => onCountChange(n)} />
          ))}
        </View>
      </View>

      <View style={styles.group}>
        <AppText variant="label" muted>
          Answers
        </AppText>
        <View accessibilityRole="radiogroup" style={styles.options}>
          {FEEDBACK_OPTIONS.map((option) => (
            <FeedbackOption
              key={option.value}
              {...option}
              selected={option.value === feedback}
              onPress={() => onFeedbackChange(option.value)}
            />
          ))}
        </View>
      </View>
    </Card>
  );
}

function FeedbackOption({
  icon,
  title,
  description,
  selected,
  onPress,
}: {
  icon: IconName;
  title: string;
  description: string;
  selected: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityLabel={title}
      accessibilityHint={description}
      accessibilityState={{ checked: selected }}
      style={({ pressed }) => [
        styles.option,
        selected
          ? { borderColor: colors.primary, backgroundColor: withAlpha(colors.primary, 0.08) }
          : { borderColor: colors.border },
        pressed && styles.pressed,
      ]}>
      <Ionicons name={icon} size={20} color={selected ? colors.primary : colors.textMuted} />
      <View style={styles.optionText}>
        <AppText variant="subheading">{title}</AppText>
        <AppText variant="caption" muted>
          {description}
        </AppText>
      </View>
      <Ionicons
        name={selected ? 'radio-button-on' : 'radio-button-off'}
        size={20}
        color={selected ? colors.primary : colors.tabInactive}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { gap: Spacing.lg },
  group: { gap: Spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  options: { gap: Spacing.sm },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1.5,
  },
  optionText: { flex: 1, gap: 2 },
  pressed: { opacity: 0.75 },
});
