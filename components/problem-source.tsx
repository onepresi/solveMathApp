import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type Props = {
  /** Photo of the problem, if it came from the camera or library. */
  imageUri?: string | null;
  /** The problem as typed, if there is no photo. */
  text?: string | null;
  /** Photo frame height. */
  height?: number;
};

/** The problem the student asked about: their photo, or what they typed. */
export function ProblemSource({ imageUri, text, height = 160 }: Props) {
  const { colors } = useTheme();

  if (imageUri) {
    return (
      <View style={[styles.photoFrame, { height, backgroundColor: colors.surfaceAlt }]}>
        <Image source={{ uri: imageUri }} style={styles.photo} contentFit="contain" accessibilityLabel="Your problem photo" />
      </View>
    );
  }

  if (!text) return null;

  return (
    <View style={[styles.typed, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.label}>
        <Ionicons name="create-outline" size={14} color={colors.textMuted} />
        <AppText variant="label" muted>
          You typed
        </AppText>
      </View>
      <AppText variant="math" selectable>
        {text}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  photoFrame: { width: '100%', borderRadius: Radius.lg, overflow: 'hidden' },
  photo: { width: '100%', height: '100%' },
  typed: {
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  label: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
});
