import { Image, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { makeStyles, radius } from '@/theme';

interface PlayerAvatarProps {
  uri: string | undefined;
  displayName: string;
  /** Marks the player's own row (accent ring). */
  highlighted?: boolean;
}

/** Another player's picture, or their initial. Decorative: the row around it carries the name. */
export function PlayerAvatar({ uri, displayName, highlighted = false }: PlayerAvatarProps) {
  const styles = useStyles();
  return (
    <View
      style={[styles.avatar, highlighted && styles.highlighted]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {uri ? (
        <Image source={{ uri }} style={styles.image} accessibilityIgnoresInvertColors />
      ) : (
        <AppText variant="labelStrong" style={styles.initial}>
          {displayName.trim().charAt(0)}
        </AppText>
      )}
    </View>
  );
}

const size = 40;

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    avatar: {
      width: size,
      height: size,
      borderRadius: radius.full,
      backgroundColor: colors.surfaceRaised,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    highlighted: { borderWidth: 2, borderColor: colors.accent },
    image: { width: '100%', height: '100%' },
    initial: { textTransform: 'none' },
  }),
);
