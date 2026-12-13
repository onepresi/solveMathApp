import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { QuestionCard } from '@/components/quiz/question-card';
import { Button } from '@/components/ui/primitives';
import { AppText } from '@/components/ui/text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { QuizQuestion } from '@/types/quiz';

type Props = {
  questions: QuizQuestion[];
  answers: (number | null)[];
  /** Which questions to page through (indexes into `questions`), e.g. only the missed ones. */
  indexes: number[];
  accent: string;
  onDone: () => void;
};

/** Reviews answers one question per page, with a tappable question strip and Back / Next. */
export function QuizReview({ questions, answers, indexes, accent, onDone }: Props) {
  const { colors } = useTheme();
  const [page, setPage] = useState(0);
  const scrollRef = useRef<ScrollView>(null);
  const stripRef = useRef<ScrollView>(null);

  const current = indexes[Math.min(page, indexes.length - 1)];
  const isFirst = page === 0;
  const isLast = page >= indexes.length - 1;

  // Each page starts at the top, and the strip keeps the current question in view.
  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
    stripRef.current?.scrollTo({ x: Math.max(0, page * (DOT + DOT_GAP) - 2 * (DOT + DOT_GAP)), animated: true });
  }, [page]);

  if (current === undefined) return null;

  return (
    <View style={styles.flex}>
      {/* Question strip */}
      <View style={[styles.stripWrap, { borderBottomColor: colors.border, backgroundColor: colors.surface }]}>
        <ScrollView
          ref={stripRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.strip}>
          {indexes.map((qi, p) => {
            const right = answers[qi] === questions[qi].correctIndex;
            const tone = right ? colors.success : colors.danger;
            const active = p === page;
            return (
              <Pressable
                key={qi}
                onPress={() => setPage(p)}
                accessibilityRole="button"
                accessibilityLabel={`Question ${qi + 1}, ${right ? 'correct' : 'incorrect'}`}
                accessibilityState={{ selected: active }}
                style={[
                  styles.dot,
                  active ? { backgroundColor: tone, borderColor: tone } : { borderColor: tone, backgroundColor: colors.surface },
                ]}>
                <AppText variant="caption" style={styles.dotText} color={active ? '#FFFFFF' : tone}>
                  {qi + 1}
                </AppText>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView ref={scrollRef} contentContainerStyle={styles.content}>
        <QuestionCard
          question={questions[current]}
          index={current}
          total={questions.length}
          selected={answers[current] ?? null}
          revealed
          accent={accent}
        />
      </ScrollView>

      <View style={[styles.footer, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
        <Button
          label="Back"
          icon="chevron-back"
          variant="secondary"
          disabled={isFirst}
          onPress={() => setPage((p) => Math.max(0, p - 1))}
          style={styles.flex}
        />
        <View style={styles.counter}>
          <AppText variant="caption" muted>
            {page + 1} / {indexes.length}
          </AppText>
        </View>
        {isLast ? (
          <Button label="Done" icon="checkmark" onPress={onDone} style={styles.flex} />
        ) : (
          <Button label="Next" onPress={() => setPage((p) => p + 1)} style={styles.flex} />
        )}
      </View>
    </View>
  );
}

const DOT = 36;
const DOT_GAP = Spacing.sm;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  stripWrap: { borderBottomWidth: StyleSheet.hairlineWidth },
  strip: { gap: DOT_GAP, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md },
  dot: {
    width: DOT,
    height: DOT,
    borderRadius: Radius.pill,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotText: { fontWeight: '700' },
  content: {
    padding: Spacing.lg,
    paddingBottom: Spacing.xxl,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  counter: { minWidth: 48, alignItems: 'center' },
});
