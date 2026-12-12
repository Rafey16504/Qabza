import { StyleSheet, View } from 'react-native';

import { useStrings } from '@/i18n';
import { useOnline } from '@/lib/network';
import { spacing } from '@/theme';

import { AppText } from './AppText';
import { Button } from './Button';
import { FormError } from './FormError';

interface LoadProblemProps {
  /** The last load failed. Nothing shows otherwise. */
  failed: boolean;
  /** The screen's own "couldn't load" sentence, for when the phone is online. */
  message: string;
  onRetry: () => void;
  /** What's on screen came from the phone (or an earlier load): offline, say so quietly instead of an error. */
  showingSaved?: boolean;
}

/**
 * Why a screen's server data didn't load, with a Retry: offline it says what still works rather than an error;
 * otherwise the screen's own message. Placed where the screen used to show only its error line.
 */
export function LoadProblem({ failed, message, onRetry, showingSaved = false }: LoadProblemProps) {
  const t = useStrings();
  const online = useOnline();
  if (!failed) return null;
  if (!online && showingSaved) {
    return (
      <AppText variant="label" accessibilityLiveRegion="polite">
        {t.offline.showingSaved}
      </AppText>
    );
  }
  return (
    <View style={styles.wrap}>
      {online ? (
        <FormError message={message} />
      ) : (
        <View accessibilityLiveRegion="polite" style={styles.text}>
          <AppText variant="labelStrong">{t.offline.title}</AppText>
          <AppText variant="label">{t.offline.body}</AppText>
        </View>
      )}
      <Button label={t.common.tryAgain} variant="secondary" onPress={onRetry} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  text: { gap: spacing.xs },
});
