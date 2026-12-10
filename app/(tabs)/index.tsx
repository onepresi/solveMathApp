import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { ProblemInputWidget } from '@/components/problem-input-widget';
import { SavedScanCard } from '@/components/saved-scan-card';
import { Card, IconBadge, ProgressBar, SectionHeader, type IconName } from '@/components/ui/primitives';
import { Screen } from '@/components/ui/screen';
import { AppText } from '@/components/ui/text';
import { Spacing } from '@/constants/theme';
import { QUIZ_SECTIONS } from '@/constants/quiz-modules';
import { TOPICS } from '@/constants/topics';
import { usePhotoPicker } from '@/hooks/use-photo-picker';
import { useTheme } from '@/hooks/use-theme';
import { countProblems, useSavedScans } from '@/lib/saved-store';
import { setProblemInput } from '@/lib/scan-session';
import { SOLUTION_TOPICS } from '@/types/solution';

const QUIZ_MODULE_COUNT = QUIZ_SECTIONS.reduce((n, s) => n + s.modules.length, 0);

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export default function DashboardScreen() {
  const { colors } = useTheme();
  const { photo, busy, takePhoto, pickPhoto, clear } = usePhotoPicker();
  const { status, scans } = useSavedScans();

  const problems = scans.flatMap((s) => s.result.problems);
  const topicStats = SOLUTION_TOPICS.map((key) => ({
    key,
    count: problems.filter((p) => p.topic === key).length,
  }))
    .filter((t) => t.count > 0)
    .sort((a, b) => b.count - a.count);

  return (
    <Screen title={greeting()} subtitle="Ready to crack some math?">
      {/* Add a problem by camera, library, or typing; then graph or solve it */}
      <ProblemInputWidget
        photo={photo}
        busy={busy}
        onTakePhoto={takePhoto}
        onPickPhoto={pickPhoto}
        onClearPhoto={clear}
        onSubmit={(action, input) => {
          setProblemInput(input);
          router.push(action === 'graph' ? '/graph' : '/solution');
        }}
      />

      {/* Shortcut to quizzes */}
      <Card onPress={() => router.navigate('/quiz')} style={styles.practice}>
        <IconBadge icon="trophy-outline" color={colors.warning} size={40} />
        <View style={styles.flex}>
          <AppText variant="subheading">Practice with a quiz</AppText>
          <AppText variant="caption" muted>
            Fresh questions for {QUIZ_MODULE_COUNT} undergraduate modules
          </AppText>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      </Card>

      {/* Stats from saved problems (hidden until there's something to count) */}
      {scans.length > 0 ? (
        <View style={styles.statsRow}>
          <StatTile icon="bookmark" color={colors.primary} value={`${scans.length}`} label="Saved" />
          <StatTile icon="checkmark-done" color={colors.success} value={`${countProblems(scans)}`} label="Problems" />
          <StatTile icon="layers" color={colors.warning} value={`${topicStats.length}`} label="Topics" />
        </View>
      ) : null}

      {/* Recently saved */}
      <SectionHeader
        title="Recently saved"
        action={scans.length > 0 ? 'See all' : undefined}
        onActionPress={() => router.navigate('/saved')}
      />
      {status === 'ready' && scans.length === 0 ? (
        <Card style={styles.emptyRow}>
          <IconBadge icon="bookmark-outline" color={colors.primary} size={40} />
          <AppText variant="caption" muted style={styles.flex}>
            Solve a problem and tap Save to keep it. It will show up here.
          </AppText>
        </Card>
      ) : (
        <View style={styles.list}>
          {scans.slice(0, 3).map((scan) => (
            <SavedScanCard key={scan.id} scan={scan} />
          ))}
        </View>
      )}

      {/* Topic mix of saved problems */}
      {topicStats.length > 0 ? (
        <>
          <SectionHeader title="Your topics" />
          <Card style={styles.progressCard}>
            {topicStats.map((t) => {
              const topic = TOPICS[t.key];
              return (
                <View key={t.key} style={styles.progressRow}>
                  <IconBadge icon={topic.icon} color={topic.color} size={34} />
                  <View style={styles.progressBody}>
                    <View style={styles.progressLabel}>
                      <AppText variant="subheading">{topic.name}</AppText>
                      <AppText variant="caption" muted>
                        {t.count} {t.count === 1 ? 'problem' : 'problems'}
                      </AppText>
                    </View>
                    <ProgressBar value={t.count / problems.length} color={topic.color} />
                  </View>
                </View>
              );
            })}
          </Card>
        </>
      ) : null}
    </Screen>
  );
}

function StatTile({ icon, color, value, label }: { icon: IconName; color: string; value: string; label: string }) {
  return (
    <Card style={styles.statTile}>
      <Ionicons name={icon} size={20} color={color} />
      <AppText variant="heading">{value}</AppText>
      <AppText variant="caption" muted numberOfLines={1}>
        {label}
      </AppText>
    </Card>
  );
}

const styles = StyleSheet.create({
  practice: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingVertical: Spacing.md },
  statsRow: { flexDirection: 'row', gap: Spacing.sm },
  statTile: { flex: 1, gap: 4, padding: Spacing.md },
  list: { gap: Spacing.sm },
  flex: { flex: 1 },
  emptyRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  progressCard: { gap: Spacing.lg },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  progressBody: { flex: 1, gap: 6 },
  progressLabel: { flexDirection: 'row', justifyContent: 'space-between' },
});
