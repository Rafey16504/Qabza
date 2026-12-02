import { StyleSheet } from 'react-native';

import { makeStyles, touch } from '@/theme';

import { AppText } from './AppText';
import { PressableScale } from './PressableScale';

interface TextLinkProps {
  label: string;
  onPress: () => void;
  /** 'link' opens a page; 'button' acts in place (e.g. switches to sign-in). */
  role?: 'link' | 'button';
  accessibilityHint?: string;
}

/** Words that act: magenta and underlined (so it reads as a link without colour), at least the touch minimum tall. */
export function TextLink({ label, onPress, role = 'link', accessibilityHint }: TextLinkProps) {
  const styles = useStyles();
  return (
    <PressableScale
      accessibilityRole={role}
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      style={styles.link}
    >
      <AppText variant="labelStrong" style={styles.text}>
        {label}
      </AppText>
    </PressableScale>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    link: { minHeight: touch.min, justifyContent: 'center' },
    text: { color: colors.accent, textDecorationLine: 'underline' },
  }),
);
