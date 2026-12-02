import { usePathname } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/tabs';
import { useEffect, useState } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/ui/AppText';
import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { useStrings } from '@/i18n';
import { makeStyles, radius, spacing, useTheme } from '@/theme';

import { isTabName, tabItems } from './tabItems';
import { floatingTabBarGapPt, floatingTabBarHeightPt } from './useTabBarInset';

/** The tabs' own screens; anything deeper is a pushed screen. */
const tabRootPaths: ReadonlySet<string> = new Set(['/', '/profile', '/social']);

/** Largest text scale the bar's labels follow; past it they'd crowd the pill (the icons carry the meaning too). */
const maxLabelScale = 1.3;

/**
 * Android's tab bar: a pill floating over the screen's bottom edge, like iOS 26's native one. Hidden while a tab has
 * a screen pushed on its stack (details read full height, the back button leads home) and while the keyboard is up.
 */
export function FloatingTabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  const t = useStrings();
  const { bottom } = useSafeAreaInsets();
  const keyboard = useKeyboardShown();
  const pathname = usePathname();
  if (!tabRootPaths.has(pathname) || keyboard) return null;

  return (
    <View
      accessibilityRole="tablist"
      style={[styles.bar, { bottom: bottom + floatingTabBarGapPt }]}
    >
      {state.routes.map((route, index) => {
        if (!isTabName(route.name)) return null;
        const item = tabItems[route.name];
        const selected = index === state.index;
        const label = item.label(t);
        return (
          <PressableScale
            key={route.key}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityState={{ selected }}
            layoutStyle={styles.grow}
            style={[styles.item, selected && styles.selected]}
            onPress={() => {
              const event = emitter.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });
              if (!selected && !event.defaultPrevented) navigateToTab(route.key);
            }}
          >
            <Icon
              name={{ ios: item.sf, android: item.md }}
              size={24}
              tintColor={selected ? colors.onSecondary : colors.textMuted}
            />
            <AppText
              variant="caption"
              numberOfLines={1}
              maxFontSizeMultiplier={maxLabelScale}
              style={selected ? styles.selectedText : styles.text}
            >
              {label}
            </AppText>
          </PressableScale>
        );
      })}
    </View>
  );
}

function useKeyboardShown(): boolean {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => {
      setShown(true);
    });
    const hide = Keyboard.addListener('keyboardDidHide', () => {
      setShown(false);
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return shown;
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    bar: {
      position: 'absolute',
      start: spacing.xl,
      end: spacing.xl,
      height: floatingTabBarHeightPt,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      padding: spacing.xs,
      borderRadius: radius.full,
      backgroundColor: colors.overlay,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
      boxShadow: colors.shadow,
    },
    grow: { flex: 1, alignSelf: 'stretch' },
    item: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.xxs,
      borderRadius: radius.full,
    },
    // Marigold like every other selected choice (DESIGN.md §6); the label says which tab, not the colour.
    selected: { backgroundColor: colors.secondary },
    selectedText: { color: colors.onSecondary, fontWeight: '600' },
    text: { color: colors.textMuted },
  }),
);
