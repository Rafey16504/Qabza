import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { TextLink } from '@/components/ui/TextLink';
import { spacing } from '@/theme';

/** "Already playing? Sign in" / "New to Qabza? Join": a question and the way to the other path. */
export function AuthSwitchLink({
  prompt,
  label,
  onPress,
}: {
  prompt: string;
  label: string;
  onPress: () => void;
}) {
  return (
    <View style={styles.wrap}>
      <AppText variant="body">{prompt}</AppText>
      <TextLink role="button" label={label} onPress={onPress} />
    </View>
  );
}

const styles = StyleSheet.create({ wrap: { alignItems: 'center', gap: spacing.xxs } });
