import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { ModuleSection } from '@/components/quiz/module-section';
import { Card } from '@/components/ui/primitives';
import { Screen } from '@/components/ui/screen';
import { AppText } from '@/components/ui/text';
import { QUIZ_SECTIONS } from '@/constants/quiz-modules';
import { Radius, Spacing } from '@/constants/theme';
import { TOPICS } from '@/constants/topics';
import { withAlpha } from '@/hooks/use-theme';
import { useSavedScans } from '@/lib/saved-store';
import { MAX_CONCEPT_LENGTH } from '@/types/lesson';
import type { SolutionTopic } from '@/types/solution';

const MAX_CONCEPTS = 12;

export default function LearnScreen() {
  const { scans } = useSavedScans();

  // Key concepts from saved solutions, most frequent first.
  const concepts = new Map<string, { label: string; topic: SolutionTopic; count: number }>();
  for (const problem of scans.flatMap((s) => s.result.problems)) {
    for (const raw of problem.keyConcepts) {
      const label = raw.trim();
      if (label.length < 2 || label.length > MAX_CONCEPT_LENGTH) continue;
      const key = label.toLowerCase();
      const entry = concepts.get(key);
      if (entry) entry.count += 1;
      else concepts.set(key, { label, topic: problem.topic, count: 1 });
    }
  }
  const topConcepts = [...concepts.values()].sort((a, b) => b.count - a.count).slice(0, MAX_CONCEPTS);

  return (
    <Screen title="Learn" subtitle="Short lessons on every undergraduate module">
      {topConcepts.length > 0 ? (
        <Card style={styles.concepts}>
          <View style={styles.conceptsHeader}>
            <AppText variant="heading">From your saved problems</AppText>
            <AppText variant="caption" muted>
              Tap a concept for a lesson on it
            </AppText>
          </View>
          <View style={styles.tags}>
            {topConcepts.map((c) => (
              <ConceptChip
                key={c.label}
                label={c.label}
                color={TOPICS[c.topic]?.color ?? TOPICS.other.color}
                onPress={() => router.push({ pathname: '/lesson', params: { concept: c.label } })}
              />
            ))}
          </View>
        </Card>
      ) : null}

      {QUIZ_SECTIONS.map((section) => (
        <ModuleSection
          key={section.id}
          section={section}
          actionLabel="lessons"
          actionIcon="chevron-forward"
          onSelect={(module) => router.push({ pathname: '/learn/[moduleId]', params: { moduleId: module.id } })}
        />
      ))}

      <AppText variant="caption" muted style={styles.center}>
        Lessons are written by AI and can occasionally contain mistakes.
      </AppText>
    </Screen>
  );
}

function ConceptChip({ label, color, onPress }: { label: string; color: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Lesson on ${label}`}
      style={({ pressed }) => [styles.chip, { backgroundColor: withAlpha(color, pressed ? 0.24 : 0.14) }]}>
      <AppText variant="caption" style={styles.chipText} color={color}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  center: { textAlign: 'center' },
  concepts: { gap: Spacing.md },
  conceptsHeader: { gap: 2 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  chip: { paddingHorizontal: Spacing.md, paddingVertical: 6, borderRadius: Radius.pill },
  chipText: { fontWeight: '700' },
});
