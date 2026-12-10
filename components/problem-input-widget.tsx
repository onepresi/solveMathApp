import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { Button, Card, type IconName } from '@/components/ui/primitives';
import { AppText } from '@/components/ui/text';
import { Fonts, Radius, Spacing } from '@/constants/theme';
import type { PickedPhoto } from '@/hooks/use-photo-picker';
import { useTheme, withAlpha } from '@/hooks/use-theme';
import type { ProblemInput } from '@/lib/scan-session';

export type ProblemAction = 'solve' | 'graph';

type Props = {
  photo: PickedPhoto | null;
  busy?: boolean;
  onTakePhoto: () => void;
  onPickPhoto: () => void;
  onClearPhoto: () => void;
  onSubmit: (action: ProblemAction, input: ProblemInput) => void;
};

const MAX_TEXT_LENGTH = 4000;

/** Math keys that are awkward on a phone keyboard. `cursor` moves the caret back after inserting. */
const SYMBOLS: { label: string; insert: string; cursor?: number; a11y: string }[] = [
  { label: 'x²', insert: '²', a11y: 'squared' },
  { label: 'xⁿ', insert: '^', a11y: 'power' },
  { label: '√', insert: '√()', cursor: -1, a11y: 'square root' },
  { label: 'π', insert: 'π', a11y: 'pi' },
  { label: '( )', insert: '()', cursor: -1, a11y: 'parentheses' },
  { label: '×', insert: '×', a11y: 'times' },
  { label: '÷', insert: '÷', a11y: 'divide' },
  { label: '=', insert: ' = ', a11y: 'equals' },
  { label: '≤', insert: ' ≤ ', a11y: 'less than or equal' },
  { label: '≥', insert: ' ≥ ', a11y: 'greater than or equal' },
  { label: '±', insert: '±', a11y: 'plus or minus' },
  { label: '∫', insert: '∫ ', a11y: 'integral' },
  { label: 'θ', insert: 'θ', a11y: 'theta' },
  { label: '°', insert: '°', a11y: 'degrees' },
  { label: '∞', insert: '∞', a11y: 'infinity' },
];

const EXAMPLES = ['x² − 5x + 6 = 0', 'y = 2x + 1 and y = −x + 4', 'Derivative of x³·sin(x)', 'x² + y² = 9'];

/**
 * Dashboard widget: get a problem in by camera, photo library, or typing,
 * then solve it step by step or graph it.
 */
export function ProblemInputWidget(props: Props) {
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState('');

  if (props.photo) return <PhotoPreview {...props} photo={props.photo} />;
  if (typing) {
    return (
      <TypeProblem
        text={text}
        onChangeText={setText}
        onClose={() => setTyping(false)}
        onSubmit={(action) => props.onSubmit(action, { kind: 'text', text: text.trim() })}
      />
    );
  }
  return <ChooseInput {...props} onType={() => setTyping(true)} />;
}

// ---------------------------------------------------------------------------
// Start: three ways to add a problem
// ---------------------------------------------------------------------------

function ChooseInput({ busy, onTakePhoto, onPickPhoto, onType }: Props & { onType: () => void }) {
  const { colors } = useTheme();

  return (
    <View style={[styles.hero, { backgroundColor: colors.primary }]}>
      <View style={styles.heroText}>
        <View style={styles.heroTitleRow}>
          <AppText variant="heading" color={colors.onPrimary} style={styles.flex}>
            Add a problem
          </AppText>
          {busy ? <ActivityIndicator color={colors.onPrimary} /> : null}
        </View>
        <AppText variant="caption" color={withAlpha(colors.onPrimary, 0.85)}>
          Snap it, upload it, or type it. Then solve it step by step or see it graphed.
        </AppText>
      </View>

      <View style={styles.tiles}>
        <InputTile label="Take photo" icon="camera" filled disabled={busy} onPress={onTakePhoto} />
        <InputTile label="Upload" icon="images" disabled={busy} onPress={onPickPhoto} />
        <InputTile label="Type it" icon="create" disabled={busy} onPress={onType} />
      </View>
    </View>
  );
}

function InputTile({
  label,
  icon,
  filled,
  disabled,
  onPress,
}: {
  label: string;
  icon: IconName;
  filled?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const fg = filled ? colors.primary : colors.onPrimary;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [
        styles.tile,
        { backgroundColor: filled ? colors.onPrimary : withAlpha(colors.onPrimary, 0.16) },
        (pressed || disabled) && styles.pressed,
      ]}>
      <Ionicons name={icon} size={24} color={fg} />
      <AppText variant="subheading" color={fg} numberOfLines={1}>
        {label}
      </AppText>
    </Pressable>
  );
}

// ---------------------------------------------------------------------------
// Type it
// ---------------------------------------------------------------------------

function TypeProblem({
  text,
  onChangeText,
  onClose,
  onSubmit,
}: {
  text: string;
  onChangeText: (text: string) => void;
  onClose: () => void;
  onSubmit: (action: ProblemAction) => void;
}) {
  const { colors } = useTheme();
  const inputRef = useRef<TextInput>(null);
  const selection = useRef({ start: text.length, end: text.length });
  // Only set right after inserting a symbol, so the caret lands in the right place.
  const [forcedSelection, setForcedSelection] = useState<{ start: number; end: number } | undefined>();
  const empty = text.trim().length === 0;

  function insert(symbol: (typeof SYMBOLS)[number]) {
    const { start, end } = selection.current;
    const next = (text.slice(0, start) + symbol.insert + text.slice(end)).slice(0, MAX_TEXT_LENGTH);
    const caret = Math.min(next.length, start + symbol.insert.length + (symbol.cursor ?? 0));
    onChangeText(next);
    selection.current = { start: caret, end: caret };
    setForcedSelection({ start: caret, end: caret });
    inputRef.current?.focus();
  }

  return (
    <Card style={styles.typeCard}>
      <View style={styles.cardHeader}>
        <AppText variant="heading" style={styles.flex}>
          Type your problem
        </AppText>
        <Pressable
          onPress={onClose}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Close typing"
          style={({ pressed }) => [styles.closeButton, { backgroundColor: colors.surfaceAlt }, pressed && styles.pressed]}>
          <Ionicons name="close" size={18} color={colors.textMuted} />
        </Pressable>
      </View>

      <TextInput
        ref={inputRef}
        value={text}
        onChangeText={onChangeText}
        onSelectionChange={(e) => {
          selection.current = e.nativeEvent.selection;
          if (forcedSelection) setForcedSelection(undefined);
        }}
        selection={forcedSelection}
        placeholder="e.g. x^2 − 5x + 6 = 0"
        placeholderTextColor={colors.textMuted}
        multiline
        autoFocus
        autoCapitalize="none"
        autoCorrect={false}
        spellCheck={false}
        maxLength={MAX_TEXT_LENGTH}
        accessibilityLabel="Math problem"
        accessibilityHint="Type an equation, expression, or word problem"
        style={[
          styles.input,
          { color: colors.text, backgroundColor: colors.surfaceAlt, borderColor: colors.border },
        ]}
      />

      {/* Math symbols */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="always"
        contentContainerStyle={styles.symbols}>
        {SYMBOLS.map((s) => (
          <Pressable
            key={s.label}
            onPress={() => insert(s)}
            accessibilityRole="button"
            accessibilityLabel={`Insert ${s.a11y}`}
            style={({ pressed }) => [
              styles.symbol,
              { backgroundColor: colors.surface, borderColor: colors.border },
              pressed && { backgroundColor: colors.primarySoft },
            ]}>
            <AppText variant="subheading" style={styles.symbolText}>
              {s.label}
            </AppText>
          </Pressable>
        ))}
      </ScrollView>

      {empty ? (
        <View style={styles.examples}>
          <AppText variant="label" muted>
            Try an example
          </AppText>
          <View style={styles.exampleRow}>
            {EXAMPLES.map((example) => (
              <Pressable
                key={example}
                onPress={() => {
                  onChangeText(example);
                  selection.current = { start: example.length, end: example.length };
                }}
                accessibilityRole="button"
                accessibilityLabel={`Use example: ${example}`}
                style={({ pressed }) => [
                  styles.example,
                  { borderColor: colors.border },
                  pressed && { backgroundColor: colors.surfaceAlt },
                ]}>
                <AppText variant="caption" style={styles.exampleText}>
                  {example}
                </AppText>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

      <SolveActions disabled={empty} onSubmit={onSubmit} />
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Photo preview
// ---------------------------------------------------------------------------

function PhotoPreview({
  photo,
  busy,
  onTakePhoto,
  onPickPhoto,
  onClearPhoto,
  onSubmit,
}: Props & { photo: PickedPhoto }) {
  const { colors } = useTheme();
  const fromCamera = photo.source === 'camera';

  return (
    <Card style={styles.previewCard}>
      <View style={styles.cardHeader}>
        <AppText variant="heading" style={styles.flex}>
          Your photo
        </AppText>
        <Pressable
          onPress={fromCamera ? onTakePhoto : onPickPhoto}
          disabled={busy}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={fromCamera ? 'Retake photo' : 'Choose a different photo'}
          style={({ pressed }) => [styles.link, (pressed || busy) && styles.pressed]}>
          <Ionicons name={fromCamera ? 'camera-reverse-outline' : 'images-outline'} size={16} color={colors.primary} />
          <AppText variant="subheading" color={colors.primary}>
            {fromCamera ? 'Retake' : 'Replace'}
          </AppText>
        </Pressable>
      </View>

      <View style={[styles.imageFrame, { backgroundColor: colors.surfaceAlt }]}>
        <Image
          source={{ uri: photo.uri }}
          style={styles.image}
          contentFit="contain"
          transition={200}
          accessibilityLabel="Preview of your math problem photo"
        />
        <Pressable
          onPress={onClearPhoto}
          accessibilityRole="button"
          accessibilityLabel="Remove photo"
          hitSlop={8}
          style={styles.removeButton}>
          <Ionicons name="close" size={18} color="#FFFFFF" />
        </Pressable>
        {busy ? (
          <View style={styles.busyOverlay}>
            <ActivityIndicator color="#FFFFFF" />
          </View>
        ) : null}
      </View>

      <SolveActions disabled={busy} onSubmit={(action) => onSubmit(action, { kind: 'photo', photo })} />
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Shared actions
// ---------------------------------------------------------------------------

function SolveActions({ disabled, onSubmit }: { disabled?: boolean; onSubmit: (action: ProblemAction) => void }) {
  return (
    <View style={styles.actions}>
      <Button label="Graph it" icon="stats-chart" disabled={disabled} style={styles.flex} onPress={() => onSubmit('graph')} />
      <Button label="Solve" icon="sparkles" disabled={disabled} style={styles.flex} onPress={() => onSubmit('solve')} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: 0.7 },

  hero: { borderRadius: Radius.lg, padding: Spacing.xl, gap: Spacing.lg },
  heroText: { gap: Spacing.xs },
  heroTitleRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  tiles: { flexDirection: 'row', gap: Spacing.sm },
  tile: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 84,
    paddingHorizontal: Spacing.xs,
    borderRadius: Radius.md,
  },

  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  closeButton: { width: 32, height: 32, borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center' },
  link: { flexDirection: 'row', alignItems: 'center', gap: 4 },

  typeCard: { gap: Spacing.md },
  input: {
    minHeight: 96,
    maxHeight: 220,
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.md,
    fontFamily: Fonts.mono,
    fontSize: 17,
    lineHeight: 24,
    textAlignVertical: 'top',
  },
  symbols: { gap: 6 },
  symbol: {
    minWidth: 44,
    height: 40,
    paddingHorizontal: Spacing.sm,
    borderRadius: Radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  symbolText: { fontSize: 17 },
  examples: { gap: Spacing.sm },
  exampleRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  example: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  exampleText: { fontWeight: '600' },

  previewCard: { gap: Spacing.md },
  imageFrame: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: Radius.md,
    overflow: 'hidden',
  },
  image: { width: '100%', height: '100%' },
  removeButton: {
    position: 'absolute',
    top: Spacing.sm,
    right: Spacing.sm,
    width: 32,
    height: 32,
    borderRadius: Radius.pill,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  busyOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actions: { flexDirection: 'row', gap: Spacing.sm },
});
