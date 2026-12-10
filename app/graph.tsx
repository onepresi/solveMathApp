import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { GraphPlot, type PlotCurve } from '@/components/graph/graph-plot';
import { ProblemSource } from '@/components/problem-source';
import { Button, Card } from '@/components/ui/primitives';
import { AppText } from '@/components/ui/text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { graphProblem } from '@/lib/graph-client';
import { compileCurve, findKeyPoints, formatNumber, type KeyPoint } from '@/lib/graph-math';
import { getProblemInput } from '@/lib/scan-session';
import type { GraphResult, GraphViewport } from '@/types/graph';

type State = { phase: 'loading' } | { phase: 'error'; message: string } | { phase: 'done'; result: GraphResult };

/** Distinct on light and dark surfaces. */
const CURVE_COLORS = ['#4F46E5', '#E0508A', '#12976B', '#F08C2E', '#2E86DE', '#A35BD6', '#0EA5A4', '#C27803'];

const LOADING_MESSAGES = ['Reading your equations…', 'Working out the curves…', 'Choosing a good view…'];

export default function GraphScreen() {
  const { colors } = useTheme();
  const [input] = useState(getProblemInput);
  const [state, setState] = useState<State>({ phase: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [scrollEnabled, setScrollEnabled] = useState(true);

  useEffect(() => {
    if (!input) return;
    const controller = new AbortController();
    setState({ phase: 'loading' });
    graphProblem(input, controller.signal)
      .then((result) => setState({ phase: 'done', result }))
      .catch((e: unknown) => {
        if (controller.signal.aborted) return;
        setState({
          phase: 'error',
          message: e instanceof Error && e.message ? e.message : 'Unexpected error while graphing. Please try again.',
        });
      });
    return () => controller.abort();
  }, [input, attempt]);

  if (!input) {
    return (
      <Centered>
        <Ionicons name="image-outline" size={40} color={colors.textMuted} />
        <AppText variant="heading">No problem yet</AppText>
        <AppText variant="body" muted style={styles.center}>
          Take a photo, upload one, or type an equation on the Dashboard to graph it.
        </AppText>
        <Button label="Back to Dashboard" onPress={() => router.back()} />
      </Centered>
    );
  }

  return (
    <SafeAreaView edges={['bottom']} style={[styles.flex, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.content} scrollEnabled={scrollEnabled}>
        <ProblemSource
          imageUri={input.kind === 'photo' ? input.photo.uri : null}
          text={input.kind === 'text' ? input.text : null}
          height={140}
        />

        {state.phase === 'loading' ? <LoadingCard /> : null}

        {state.phase === 'error' ? (
          <Card style={styles.messageCard}>
            <Ionicons name="cloud-offline-outline" size={32} color={colors.danger} />
            <AppText variant="heading">Couldn&apos;t graph this one</AppText>
            <AppText variant="body" muted style={styles.center}>
              {state.message}
            </AppText>
            <View style={styles.actionsRow}>
              <Button label="Try again" icon="refresh" onPress={() => setAttempt((n) => n + 1)} style={styles.flex} />
            </View>
          </Card>
        ) : null}

        {state.phase === 'done' ? (
          <GraphResults
            result={state.result}
            typed={input.kind === 'text'}
            onInteractionChange={(a) => setScrollEnabled(!a)}
          />
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function GraphResults({
  result,
  typed,
  onInteractionChange,
}: {
  result: GraphResult;
  typed: boolean;
  onInteractionChange: (active: boolean) => void;
}) {
  const { colors } = useTheme();
  const [viewport, setViewport] = useState<GraphViewport>(result.viewport);
  const [hidden, setHidden] = useState<string[]>([]);

  if (result.status !== 'graphed' || result.curves.length === 0) {
    const unreadable = result.status === 'unreadable';
    return (
      <Card style={styles.messageCard}>
        <Ionicons name={unreadable ? 'eye-off-outline' : 'help-circle-outline'} size={32} color={colors.warning} />
        <AppText variant="heading">
          {unreadable ? (typed ? "Couldn't understand that" : "Couldn't read the photo") : 'Nothing to graph'}
        </AppText>
        <AppText variant="body" muted style={styles.center}>
          {result.message ?? (typed ? 'Try typing an equation like y = x^2 − 4.' : 'Try a clearer photo of an equation or function.')}
        </AppText>
        <View style={styles.actionsCol}>
          <Button
            label={typed ? 'Edit your problem' : 'Take another photo'}
            icon={typed ? 'create-outline' : 'camera'}
            onPress={() => router.back()}
          />
          {!unreadable ? (
            <Button label="Solve it instead" icon="sparkles" variant="secondary" onPress={() => router.replace('/solution')} />
          ) : null}
        </View>
      </Card>
    );
  }

  // Pieces of one piecewise function share a label, a color, and a legend row.
  const labels = [...new Set(result.curves.map((c) => c.label))];
  const colorOf = (label: string) => CURVE_COLORS[labels.indexOf(label) % CURVE_COLORS.length];
  const compiled = result.curves.map(compileCurve);
  const plotCurves: PlotCurve[] = [];
  compiled.forEach((curve, i) => {
    if (curve) {
      const label = result.curves[i].label;
      plotCurves.push({ curve, color: colorOf(label), visible: !hidden.includes(label) });
    }
  });
  const keyPoints = findKeyPoints(
    plotCurves.map((c) => c.curve),
    result.viewport
  );
  const plotLabels = result.curves.filter((_, i) => compiled[i]).map((c) => c.label);

  const toggle = (label: string) =>
    setHidden((h) => (h.includes(label) ? h.filter((l) => l !== label) : [...h, label]));

  return (
    <View style={styles.results}>
      <AppText variant="title" style={styles.title}>
        {result.title}
      </AppText>

      {result.message ? (
        <View style={[styles.note, { backgroundColor: colors.warningSoft }]}>
          <Ionicons name="information-circle" size={18} color={colors.warning} />
          <AppText variant="caption" style={styles.flex}>
            {result.message}
          </AppText>
        </View>
      ) : null}

      <GraphPlot
        curves={plotCurves}
        keyPoints={keyPoints}
        viewport={viewport}
        onViewportChange={setViewport}
        onReset={() => setViewport(result.viewport)}
        onInteractionChange={onInteractionChange}
        accessibilityLabel={`${result.title}. ${labels.join(', ')}`}
      />

      {/* Legend */}
      <Card style={styles.gapMd}>
        <AppText variant="label" muted>
          Equations
        </AppText>
        {labels.map((label) => {
          const visible = !hidden.includes(label);
          return (
            <Pressable
              key={label}
              onPress={() => toggle(label)}
              accessibilityRole="switch"
              accessibilityLabel={label}
              accessibilityState={{ checked: visible }}
              accessibilityHint={visible ? 'Hide this curve' : 'Show this curve'}
              style={({ pressed }) => [styles.legendRow, pressed && styles.pressed]}>
              <View style={[styles.swatch, { backgroundColor: colorOf(label) }, !visible && styles.faded]} />
              <AppText variant="math" style={[styles.flex, !visible && styles.faded]} selectable>
                {label}
              </AppText>
              <Ionicons name={visible ? 'eye-outline' : 'eye-off-outline'} size={20} color={colors.textMuted} />
            </Pressable>
          );
        })}
      </Card>

      {/* Key points */}
      {keyPoints.length > 0 ? (
        <Card style={styles.gapMd}>
          <AppText variant="label" muted>
            Key points
          </AppText>
          {keyPoints.map((p, i) => (
            <KeyPointRow key={i} point={p} labels={plotLabels} colorOf={colorOf} multiCurve={labels.length > 1} />
          ))}
        </Card>
      ) : null}

      {/* Insights */}
      {result.insights.length > 0 ? (
        <Card style={styles.gapMd}>
          <View style={styles.row}>
            <Ionicons name="bulb-outline" size={18} color={colors.warning} />
            <AppText variant="subheading">What to notice</AppText>
          </View>
          {result.insights.map((text, i) => (
            <View key={i} style={styles.bullet}>
              <View style={[styles.bulletDot, { backgroundColor: colors.warning }]} />
              <AppText variant="body" style={styles.flex} selectable>
                {text}
              </AppText>
            </View>
          ))}
        </Card>
      ) : null}

      <Button label="Solve this problem" icon="sparkles" variant="secondary" onPress={() => router.replace('/solution')} />

      <AppText variant="caption" muted style={styles.center}>
        Equations are read by AI and can be misread. Check them against your problem. Key points are calculated from
        the equations shown.
      </AppText>
    </View>
  );
}

function KeyPointRow({
  point,
  labels,
  colorOf,
  multiCurve,
}: {
  point: KeyPoint;
  labels: string[];
  colorOf: (label: string) => string;
  multiCurve: boolean;
}) {
  const coords = `(${formatNumber(point.x)}, ${formatNumber(point.y)})`;
  const names = point.curves.map((i) => labels[i]);
  const kind = { 'x-intercept': 'x-intercept', 'y-intercept': 'y-intercept', intersection: 'Intersection' }[point.kind];
  return (
    <View style={styles.pointRow}>
      <View style={[styles.pointDot, { backgroundColor: colorOf(names[0]) }]} />
      <View style={styles.flex}>
        <AppText variant="subheading">{kind}</AppText>
        {multiCurve ? (
          <AppText variant="caption" muted numberOfLines={2}>
            {names.join('  and  ')}
          </AppText>
        ) : null}
      </View>
      <AppText variant="math" selectable>
        {coords}
      </AppText>
    </View>
  );
}

function LoadingCard() {
  const { colors } = useTheme();
  const [i, setI] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setI((n) => (n + 1) % LOADING_MESSAGES.length), 3000);
    return () => clearInterval(id);
  }, []);

  return (
    <Card style={styles.messageCard}>
      <ActivityIndicator size="large" color={colors.primary} />
      <AppText variant="heading">{LOADING_MESSAGES[i]}</AppText>
      <AppText variant="caption" muted style={styles.center}>
        This usually takes a few seconds.
      </AppText>
    </Card>
  );
}

function Centered({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  return <View style={[styles.centered, { backgroundColor: colors.background }]}>{children}</View>;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  pressed: { opacity: 0.7 },
  faded: { opacity: 0.35 },
  content: {
    padding: Spacing.lg,
    paddingBottom: Spacing.xxl * 2,
    gap: Spacing.lg,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  messageCard: { alignItems: 'center', gap: Spacing.md, paddingVertical: Spacing.xxl },
  actionsRow: { flexDirection: 'row', alignSelf: 'stretch' },
  actionsCol: { alignSelf: 'stretch', gap: Spacing.sm },
  results: { gap: Spacing.lg },
  title: { fontSize: 22, lineHeight: 28 },
  note: {
    flexDirection: 'row',
    gap: Spacing.sm,
    padding: Spacing.md,
    borderRadius: Radius.md,
    alignItems: 'flex-start',
  },
  gapMd: { gap: Spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, minHeight: 36 },
  swatch: { width: 22, height: 4, borderRadius: 2 },
  pointRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  pointDot: { width: 10, height: 10, borderRadius: 5 },
  bullet: { flexDirection: 'row', gap: Spacing.sm, alignItems: 'flex-start' },
  bulletDot: { width: 6, height: 6, borderRadius: 3, marginTop: 8 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.md, padding: Spacing.xxl },
});
