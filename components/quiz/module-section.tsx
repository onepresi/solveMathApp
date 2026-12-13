import Ionicons from '@expo/vector-icons/Ionicons';
import { Fragment } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Card, IconBadge, Tag, type IconName } from '@/components/ui/primitives';
import { AppText } from '@/components/ui/text';
import type { QuizModule, QuizSection } from '@/constants/quiz-modules';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type Props = {
  section: QuizSection;
  onSelect: (module: QuizModule) => void;
  /** What tapping a module opens, for screen readers, e.g. "quiz" or "lessons". */
  actionLabel?: string;
  actionIcon?: IconName;
};

/** A subject (e.g. Calculus) and its course modules. Used by the Quiz and Learn tabs. */
export function ModuleSection({ section, onSelect, actionLabel = 'quiz', actionIcon = 'play-circle' }: Props) {
  const { colors } = useTheme();
  const count = section.modules.length;

  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <IconBadge icon={section.icon} color={section.color} size={32} />
        <AppText variant="heading" style={styles.flex}>
          {section.name}
        </AppText>
        <AppText variant="caption" muted>
          {count} {count === 1 ? 'module' : 'modules'}
        </AppText>
      </View>

      <Card style={styles.card}>
        {section.modules.map((module, i) => (
          <Fragment key={module.id}>
            {i > 0 ? <View style={[styles.divider, { backgroundColor: colors.border }]} /> : null}
            <Pressable
              onPress={() => onSelect(module)}
              accessibilityRole="button"
              accessibilityLabel={`${module.name} ${actionLabel}`}
              accessibilityHint={module.summary}
              style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surfaceAlt }]}>
              <View style={styles.rowText}>
                <View style={styles.titleRow}>
                  <AppText variant="subheading" style={styles.flexShrink}>
                    {module.name}
                  </AppText>
                  <Tag label={`Year ${module.year}`} color={section.color} />
                </View>
                <AppText variant="caption" muted>
                  {module.summary}
                </AppText>
              </View>
              <Ionicons
                name={actionIcon}
                size={actionIcon === 'chevron-forward' ? 18 : 28}
                color={actionIcon === 'chevron-forward' ? colors.textMuted : section.color}
              />
            </Pressable>
          </Fragment>
        ))}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: Spacing.md },
  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  flex: { flex: 1 },
  flexShrink: { flexShrink: 1 },
  card: { padding: 0, overflow: 'hidden' },
  divider: { height: StyleSheet.hairlineWidth, marginLeft: Spacing.lg },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  rowText: { flex: 1, gap: 2 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, flexWrap: 'wrap' },
});
