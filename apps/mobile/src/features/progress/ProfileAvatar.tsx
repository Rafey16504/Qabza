import { ActivityIndicator, Alert, Image, StyleSheet } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { PressableScale } from '@/components/ui/PressableScale';
import { useStrings } from '@/i18n';
import { makeStyles, radius, useTheme } from '@/theme';

interface ProfileAvatarProps {
  uri: string | null;
  /** The first letter stands in for a missing picture. */
  displayName: string | null;
  busy: boolean;
  onChoose: () => void;
  onRemove: () => void;
}

/** The player's picture (or initial). Tap to choose one; with a picture, tap offers change or remove. */
export function ProfileAvatar({ uri, displayName, busy, onChoose, onRemove }: ProfileAvatarProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  const t = useStrings();
  const a = t.progress.avatar;

  const onPress = () => {
    if (!uri) {
      onChoose();
      return;
    }
    Alert.alert(a.menuTitle, undefined, [
      { text: a.change, onPress: onChoose },
      { text: a.remove, style: 'destructive', onPress: onRemove },
      { text: t.common.cancel, style: 'cancel' },
    ]);
  };

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={a.label}
      accessibilityHint={uri ? a.hintChange : a.hintChoose}
      accessibilityState={{ busy }}
      disabled={busy}
      onPress={onPress}
      style={styles.avatar}
    >
      {uri ? (
        <Image source={{ uri }} style={styles.image} accessibilityIgnoresInvertColors />
      ) : (
        <AppText variant="title" style={styles.initial}>
          {displayName?.trim().charAt(0) ?? ''}
        </AppText>
      )}
      {busy ? <ActivityIndicator style={styles.busy} color={colors.accent} /> : null}
    </PressableScale>
  );
}

const size = 72;

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    avatar: {
      width: size,
      height: size,
      borderRadius: radius.full,
      backgroundColor: colors.surfaceRaised,
      borderWidth: 2,
      borderColor: colors.accent,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    image: { width: '100%', height: '100%' },
    initial: { textTransform: 'none' },
    busy: { position: 'absolute' },
  }),
);
