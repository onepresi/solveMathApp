import { useEffect, useRef, useState } from 'react';
import { PanResponder, StyleSheet, View, type GestureResponderEvent } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';

import { IconButton } from '@/components/ui/primitives';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  curveSegments,
  formatNumber,
  niceTicks,
  panViewport,
  zoomViewport,
  type CompiledCurve,
  type KeyPoint,
} from '@/lib/graph-math';
import type { GraphViewport } from '@/types/graph';

export type PlotCurve = { curve: CompiledCurve; color: string; visible: boolean };

type Props = {
  curves: PlotCurve[];
  keyPoints: KeyPoint[];
  viewport: GraphViewport;
  onViewportChange: (vp: GraphViewport) => void;
  onReset: () => void;
  /** True while the user is dragging or pinching, so a parent ScrollView can stop scrolling. */
  onInteractionChange?: (active: boolean) => void;
  accessibilityLabel: string;
};

const MAX_SIZE = 560;
const LABEL_SIZE = 10;

/** Square, zoomable, pannable plot of the given curves. */
export function GraphPlot({
  curves,
  keyPoints,
  viewport,
  onViewportChange,
  onReset,
  onInteractionChange,
  accessibilityLabel,
}: Props) {
  const { colors } = useTheme();
  const [size, setSize] = useState(0);

  // Gesture handlers are created once, so they read the latest values from refs.
  const latest = useRef({ viewport, size, onViewportChange, onInteractionChange });
  useEffect(() => {
    latest.current = { viewport, size, onViewportChange, onInteractionChange };
  });
  const gesture = useRef<{ start: GraphViewport; pinchDistance: number | null }>({
    start: viewport,
    pinchDistance: null,
  });

  const [responder] = useState(() =>
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        gesture.current = { start: latest.current.viewport, pinchDistance: null };
        latest.current.onInteractionChange?.(true);
      },
      onPanResponderMove: (evt, g) => {
        const { size: px, onViewportChange: emit } = latest.current;
        if (px === 0) return;
        const touches = evt.nativeEvent.touches;
        if (touches.length >= 2) {
          const d = touchDistance(evt);
          if (gesture.current.pinchDistance == null) {
            // Pinch started mid-gesture: zoom from the current view.
            gesture.current = { start: latest.current.viewport, pinchDistance: d };
            return;
          }
          if (d > 0) emit(zoomViewport(gesture.current.start, gesture.current.pinchDistance / d));
          return;
        }
        if (gesture.current.pinchDistance != null) return; // finishing a pinch; ignore the stray finger
        const s = gesture.current.start;
        const dx = (-g.dx / px) * (s.xMax - s.xMin);
        const dy = (g.dy / px) * (s.yMax - s.yMin);
        emit(panViewport(s, dx, dy));
      },
      onPanResponderRelease: () => latest.current.onInteractionChange?.(false),
      onPanResponderTerminate: () => latest.current.onInteractionChange?.(false),
    })
  );

  const toX = (x: number) => ((x - viewport.xMin) / (viewport.xMax - viewport.xMin)) * size;
  const toY = (y: number) => size - ((y - viewport.yMin) / (viewport.yMax - viewport.yMin)) * size;

  const xTicks = size > 0 ? niceTicks(viewport.xMin, viewport.xMax, size < 360 ? 6 : 8) : [];
  const yTicks = size > 0 ? niceTicks(viewport.yMin, viewport.yMax, size < 360 ? 6 : 8) : [];
  // Axis lines when the origin is in view; otherwise labels sit on the nearest edge.
  const axisY = Math.min(size - LABEL_SIZE - 4, Math.max(LABEL_SIZE + 4, toY(0)));
  const axisX = Math.min(size - 4, Math.max(4, toX(0)));
  const showXAxis = viewport.yMin <= 0 && viewport.yMax >= 0;
  const showYAxis = viewport.xMin <= 0 && viewport.xMax >= 0;

  return (
    <View
      style={[styles.frame, { backgroundColor: colors.surface, borderColor: colors.border }]}
      onLayout={(e) => setSize(Math.min(MAX_SIZE, Math.floor(e.nativeEvent.layout.width)))}>
      <View
        {...responder.panHandlers}
        accessible
        accessibilityRole="image"
        accessibilityLabel={accessibilityLabel}
        accessibilityHint="Drag to move the graph. Pinch or use the buttons to zoom."
        style={[styles.canvas, { height: size || undefined }]}>
        {size > 0 ? (
          <Svg width={size} height={size}>
            <Rect x={0} y={0} width={size} height={size} fill={colors.surface} />

            {/* Grid */}
            <G stroke={colors.border} strokeWidth={1}>
              {xTicks.map((t) => (
                <Line key={`gx${t}`} x1={toX(t)} x2={toX(t)} y1={0} y2={size} />
              ))}
              {yTicks.map((t) => (
                <Line key={`gy${t}`} x1={0} x2={size} y1={toY(t)} y2={toY(t)} />
              ))}
            </G>

            {/* Axes */}
            <G stroke={colors.textMuted} strokeWidth={1.5}>
              {showXAxis ? <Line x1={0} x2={size} y1={toY(0)} y2={toY(0)} /> : null}
              {showYAxis ? <Line x1={toX(0)} x2={toX(0)} y1={0} y2={size} /> : null}
            </G>

            {/* Curves */}
            {curves.map((c, i) =>
              c.visible ? (
                <Path
                  key={i}
                  d={toPath(curveSegments(c.curve, viewport), toX, toY)}
                  stroke={c.color}
                  strokeWidth={2.5}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  fill="none"
                />
              ) : null
            )}

            {/* Key points */}
            {keyPoints.map((p, i) =>
              p.curves.every((ci) => curves[ci]?.visible) ? (
                <Circle
                  key={`kp${i}`}
                  cx={toX(p.x)}
                  cy={toY(p.y)}
                  r={4.5}
                  fill={curves[p.curves[0]]?.color ?? colors.text}
                  stroke={colors.surface}
                  strokeWidth={1.5}
                />
              ) : null
            )}

            {/* Tick labels */}
            <G>
              {xTicks.map((t) =>
                t === 0 && showYAxis ? null : (
                  <SvgText
                    key={`lx${t}`}
                    x={toX(t)}
                    y={axisY + LABEL_SIZE + 3}
                    fontSize={LABEL_SIZE}
                    fill={colors.textMuted}
                    textAnchor="middle">
                    {formatNumber(t)}
                  </SvgText>
                )
              )}
              {yTicks.map((t) =>
                t === 0 ? null : (
                  <SvgText
                    key={`ly${t}`}
                    x={axisX > size - 40 ? axisX - 4 : axisX + 4}
                    y={toY(t) + LABEL_SIZE / 2 - 1}
                    fontSize={LABEL_SIZE}
                    fill={colors.textMuted}
                    textAnchor={axisX > size - 40 ? 'end' : 'start'}>
                    {formatNumber(t)}
                  </SvgText>
                )
              )}
            </G>
          </Svg>
        ) : null}
      </View>

      <View style={styles.controls} pointerEvents="box-none">
        <IconButton icon="add" accessibilityLabel="Zoom in" onPress={() => onViewportChange(zoomViewport(viewport, 0.5))} />
        <IconButton icon="remove" accessibilityLabel="Zoom out" onPress={() => onViewportChange(zoomViewport(viewport, 2))} />
        <IconButton icon="scan-outline" accessibilityLabel="Reset view" onPress={onReset} />
      </View>
    </View>
  );
}

function toPath(segments: { x: number; y: number }[][], toX: (x: number) => number, toY: (y: number) => number) {
  return segments
    .map((seg) => seg.map((p, i) => `${i === 0 ? 'M' : 'L'}${toX(p.x).toFixed(1)} ${toY(p.y).toFixed(1)}`).join(''))
    .join('');
}

function touchDistance(evt: GestureResponderEvent) {
  const [a, b] = evt.nativeEvent.touches;
  return Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY);
}

const styles = StyleSheet.create({
  frame: {
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    alignItems: 'center',
  },
  canvas: { width: '100%', maxWidth: MAX_SIZE, aspectRatio: 1 },
  controls: { position: 'absolute', top: Spacing.sm, right: Spacing.sm, gap: Spacing.sm },
});
