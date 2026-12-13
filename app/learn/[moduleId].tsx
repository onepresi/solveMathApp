import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Fragment } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EmptyState } from '@/components/empty-state';
import { Button, Card, IconBadge, Tag } from '@/components/ui/primitives';
import { AppText } from '@/components/ui/text';
import { findQuizModule } from '@/constants/quiz-modules';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme, withAlpha } from '@/hooks/use-theme';
import { lessonKey, useOpenedLessons } from '@/lib/lesson-client';

/** A module's lessons, one per syllabus subtopic, plus a shortcut to quiz on it. */
export default function ModuleLessonsScreen() {
  const { colors } = useTheme();
  const { moduleId } = useLocalSearchParams<{ moduleId: string }>();
  const match = findQuizModule(moduleId ?? '');

  const openedLessons = useOpenedLessons();

  if (!match) {
    return (
      <View style={[styles.centered, { backgroundColor: colors.background }]}>
        <Stack.Screen options={{ title: 'Lessons' }} />
        <EmptyState icon="school-outline" title="Module not found" message="This module may have been renamed.">
          <Button label="Back to Learn" onPress={() => router.back()} />
        </EmptyState>
      </View>
    );
  }

  const { section, module } = match;
  const isOpened = (subtopic: string) => openedLessons.has(lessonKey({ moduleId: module.id, subtopic }));
  const opened = module.syllabus.filter(isOpened).length;

  return (
    <SafeAreaView edges={['bottom']} style={[styles.flex, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ title: module.name }} />
      <ScrollView contentContainerStyle={styles.content}>
        <Card style={styles.intro}>
          <View style={styles.row}>
            <IconBadge icon={section.icon} color={section.color} size={44} />
            <View style={styles.flex}>
              <AppText variant="caption" muted>
                {section.name}
              </AppText>
              <AppText variant="heading">{module.name}</AppText>
            </View>
            <Tag label={`Year ${module.year}`} color={section.color} />
          </View>
          <AppText variant="body" muted>
            {module.summary}. {module.syllabus.length} short lessons, each with worked examples and a quick check.
          </AppText>
          {opened > 0 ? (
            <AppText variant="caption" color={colors.success}>
              {opened} of {module.syllabus.length} opened this session
            </AppText>
          ) : null}
        </Card>

        <Card style={styles.list}>
          {module.syllabus.map((subtopic, i) => {
            const done = isOpened(subtopic);
            return (
              <Fragment key={subtopic}>
                {i > 0 ? <View style={[styles.divider, { backgroundColor: colors.border }]} /> : null}
                <Pressable
                  onPress={() =>
                    router.push({ pathname: '/lesson', params: { moduleId: module.id, subtopic } })
                  }
                  accessibilityRole="button"
                  accessibilityLabel={`Lesson ${i + 1}: ${subtopic}${done ? ', opened' : ''}`}
                  style={({ pressed }) => [styles.lessonRow, pressed && { backgroundColor: colors.surfaceAlt }]}>
                  <View
                    style={[
                      styles.number,
                      { backgroundColor: done ? colors.success : withAlpha(section.color, 0.14) },
                    ]}>
                    {done ? (
                      <Ionicons name="checkmark" size={16} color="#FFFFFF" />
                    ) : (
                      <AppText variant="caption" style={styles.bold} color={section.color}>
                        {i + 1}
                      </AppText>
                    )}
                  </View>
                  <AppText variant="subheading" style={styles.flex}>
                    {subtopic}
                  </AppText>
                  <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
                </Pressable>
              </Fragment>
            );
          })}
        </Card>

        <Button
          label={`Quiz me on ${module.name}`}
          icon="trophy-outline"
          variant="secondary"
          onPress={() =>
            router.push({ pathname: '/quiz/[moduleId]', params: { moduleId: module.id, count: '10', feedback: 'instant' } })
          }
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bold: { fontWeight: '700' },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.lg },
  content: {
    padding: Spacing.lg,
    paddingBottom: Spacing.xxl * 2,
    gap: Spacing.lg,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  intro: { gap: Spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  list: { padding: 0, overflow: 'hidden' },
  divider: { height: StyleSheet.hairlineWidth, marginLeft: Spacing.lg + 28 + Spacing.md },
  lessonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    minHeight: 56,
  },
  number: { width: 28, height: 28, borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center' },
});
