import Ionicons from '@expo/vector-icons/Ionicons';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { QuestionCard } from '@/components/quiz/question-card';
import { Button, Card, Tag, type IconName } from '@/components/ui/primitives';
import { AppText } from '@/components/ui/text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme, withAlpha } from '@/hooks/use-theme';
import type { LessonCore, LessonPractice } from '@/types/lesson';

type Props = {
  core: LessonCore;
  /** Null while the examples and checks are still being written. */
  practice: LessonPractice | null;
  practiceError: string | null;
  onRetryPractice: () => void;
  accent: string;
  /** Small label above the title, e.g. the module name. */
  eyebrow?: string;
};

/**
 * A lesson: the explanation first, then worked examples, mistakes to avoid,
 * quick checks, and a recap once they arrive.
 */
export function LessonContent({ core, practice, practiceError, onRetryPractice, accent, eyebrow }: Props) {
  const { colors } = useTheme();
  return (
    <View style={styles.container}>
      <Explanation lesson={core} accent={accent} eyebrow={eyebrow} />
      {practice ? (
        <Practice practice={practice} accent={accent} />
      ) : practiceError ? (
        <Card style={styles.pending}>
          <Ionicons name="cloud-offline-outline" size={28} color={colors.danger} />
          <AppText variant="subheading" style={styles.center}>
            Couldn&apos;t load the worked examples and practice questions
          </AppText>
          <AppText variant="caption" muted style={styles.center}>
            {practiceError}
          </AppText>
          <Button label="Try again" icon="refresh" variant="secondary" onPress={onRetryPractice} />
        </Card>
      ) : (
        <PracticePending accent={accent} />
      )}
    </View>
  );
}

function PracticePending({ accent }: { accent: string }) {
  const { colors } = useTheme();
  return (
    <Card style={styles.pending}>
      <ActivityIndicator color={accent} />
      <AppText variant="subheading" style={styles.center}>
        Writing worked examples and practice questions…
      </AppText>
      <View style={styles.skeleton}>
        {[0.9, 0.75, 0.6].map((w) => (
          <View key={w} style={[styles.skeletonLine, { width: `${w * 100}%`, backgroundColor: colors.surfaceAlt }]} />
        ))}
      </View>
    </Card>
  );
}

function Explanation({ lesson, accent, eyebrow }: { lesson: LessonCore; accent: string; eyebrow?: string }) {
  const { colors } = useTheme();

  return (
    <View style={styles.container}>
      {/* Title */}
      <View style={styles.header}>
        {eyebrow ? <Tag label={eyebrow} color={accent} /> : null}
        <AppText variant="title" style={styles.title}>
          {lesson.title}
        </AppText>
        <AppText variant="body" muted>
          {lesson.summary}
        </AppText>
      </View>

      {lesson.prerequisites.length > 0 ? (
        <View style={[styles.prereq, { backgroundColor: colors.surfaceAlt }]}>
          <AppText variant="label" muted>
            Before you start
          </AppText>
          <AppText variant="caption">{lesson.prerequisites.join(' · ')}</AppText>
        </View>
      ) : null}

      {/* Core ideas */}
      {lesson.sections.map((section, i) => (
        <Card key={i} style={styles.gapMd}>
          <View style={styles.row}>
            <View style={[styles.stepDot, { backgroundColor: accent }]}>
              <AppText variant="caption" style={styles.bold} color="#FFFFFF">
                {i + 1}
              </AppText>
            </View>
            <AppText variant="heading" style={styles.flex}>
              {section.heading.replace(/^\s*\d+[.)]\s*/, '')}
            </AppText>
          </View>
          {paragraphs(section.body).map((p, j) => (
            <AppText key={j} variant="body" selectable style={styles.paragraph}>
              {p}
            </AppText>
          ))}
          {section.formula?.trim() ? (
            <View style={[styles.formula, { backgroundColor: withAlpha(accent, 0.1), borderLeftColor: accent }]}>
              <AppText variant="math" selectable>
                {section.formula.trim()}
              </AppText>
            </View>
          ) : null}
        </Card>
      ))}

    </View>
  );
}

function Practice({ practice: lesson, accent }: { practice: LessonPractice; accent: string }) {
  const { colors } = useTheme();
  const [answers, setAnswers] = useState<(number | null)[]>(() => lesson.checks.map(() => null));
  const answered = answers.filter((a) => a !== null).length;
  const correct = answers.filter((a, i) => a !== null && a === lesson.checks[i]?.correctIndex).length;

  return (
    <View style={styles.container}>
      {/* Worked examples */}
      {lesson.examples.map((example, i) => (
        <Block key={i} icon="create-outline" title={`Worked example ${i + 1}`} iconColor={accent}>
          <AppText variant="math" selectable>
            {example.problem}
          </AppText>
          <View style={styles.steps}>
            {example.steps.map((step, j) => (
              <View key={j} style={styles.step}>
                <AppText variant="caption" style={styles.bold} color={accent}>
                  Step {j + 1}
                </AppText>
                <AppText variant="body" muted selectable>
                  {step.explanation}
                </AppText>
                {step.work.trim() ? (
                  <View style={[styles.work, { backgroundColor: colors.surfaceAlt }]}>
                    <AppText variant="math" style={styles.workText} selectable>
                      {step.work.trim()}
                    </AppText>
                  </View>
                ) : null}
              </View>
            ))}
          </View>
          <View style={[styles.answer, { backgroundColor: colors.successSoft }]}>
            <Ionicons name="checkmark-circle" size={18} color={colors.success} />
            <AppText variant="math" style={styles.flex} selectable>
              {example.answer}
            </AppText>
          </View>
        </Block>
      ))}

      {/* Common mistakes */}
      {lesson.commonMistakes.length > 0 ? (
        <Block icon="alert-circle-outline" title="Watch out for" iconColor={colors.danger}>
          {lesson.commonMistakes.map((m, i) => (
            <View key={i} style={styles.bullet}>
              <View style={[styles.bulletDot, { backgroundColor: colors.danger }]} />
              <AppText variant="body" style={styles.flex} selectable>
                {m}
              </AppText>
            </View>
          ))}
        </Block>
      ) : null}

      {/* Quick checks */}
      {lesson.checks.length > 0 ? (
        <View style={styles.gapMd}>
          <View style={styles.checksHeader}>
            <AppText variant="heading" style={styles.flex}>
              Check your understanding
            </AppText>
            {answered > 0 ? (
              <AppText variant="caption" muted>
                {correct} of {answered} correct
              </AppText>
            ) : null}
          </View>
          {lesson.checks.map((q, i) => (
            <QuestionCard
              key={i}
              question={q}
              index={i}
              total={lesson.checks.length}
              selected={answers[i] ?? null}
              revealed={answers[i] != null}
              accent={accent}
              onSelect={(choice) => setAnswers((prev) => prev.map((a, j) => (j === i ? choice : a)))}
            />
          ))}
        </View>
      ) : null}

      {/* Recap */}
      <Block icon="bookmark-outline" title="Recap" iconColor={colors.primary}>
        <AppText variant="body" selectable>
          {lesson.recap}
        </AppText>
      </Block>
    </View>
  );
}

function Block({ icon, title, iconColor, children }: { icon: IconName; title: string; iconColor: string; children: ReactNode }) {
  return (
    <Card style={styles.gapMd}>
      <View style={styles.row}>
        <Ionicons name={icon} size={18} color={iconColor} />
        <AppText variant="subheading">{title}</AppText>
      </View>
      {children}
    </Card>
  );
}

function paragraphs(text: string) {
  return text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

const styles = StyleSheet.create({
  container: { gap: Spacing.lg },
  flex: { flex: 1 },
  bold: { fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  gapMd: { gap: Spacing.md },
  header: { gap: Spacing.sm },
  title: { fontSize: 26, lineHeight: 32 },
  prereq: { borderRadius: Radius.md, padding: Spacing.md, gap: 4 },
  stepDot: { width: 26, height: 26, borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center' },
  paragraph: { lineHeight: 23 },
  formula: { borderRadius: Radius.sm, borderLeftWidth: 3, padding: Spacing.md },
  steps: { gap: Spacing.md },
  step: { gap: 4 },
  work: { borderRadius: Radius.md, padding: Spacing.md, marginTop: 2 },
  workText: { fontSize: 15, lineHeight: 24 },
  answer: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, borderRadius: Radius.md, padding: Spacing.md },
  bullet: { flexDirection: 'row', gap: Spacing.sm, alignItems: 'flex-start' },
  bulletDot: { width: 6, height: 6, borderRadius: 3, marginTop: 8 },
  checksHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginBottom: -Spacing.xs },
  center: { textAlign: 'center' },
  pending: { alignItems: 'center', gap: Spacing.md, paddingVertical: Spacing.xl },
  skeleton: { alignSelf: 'stretch', gap: Spacing.sm },
  skeletonLine: { height: 10, borderRadius: 5 },
});
