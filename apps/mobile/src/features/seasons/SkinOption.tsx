import { Image, StyleSheet, View } from 'react-native';

import { cardStyle } from '@/components/ui/Card';
import { AppText } from '@/components/ui/AppText';
import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { skinTiles } from '@/features/map/skinImages';
import { territoryStyleFor } from '@/features/map/territoryStyle';
import { useStrings } from '@/i18n';
import { makeStyles, radius, spacing, touch, useTheme } from '@/theme';

import type { Skin } from './seasonsApi';

interface SkinOptionProps {
  skin: Skin;
  busy: boolean;
  onChoose: () => void;
}

/** One skin as a radio row: a swatch of your colour with the pattern, its name, and what unlocks it. */
export function SkinOption({ skin, busy, onChoose }: SkinOptionProps) {
  const styles = useStyles();
  const { colors, scheme } = useTheme();
  const t = useStrings();
  const s = t.seasons;
  const name = s.skinNames[skin.id];
  const state = skin.selected
    ? s.inUse
    : skin.unlocked
      ? ''
      : skin.badgeId
        ? s.unlockWith(s.badgeNames[skin.badgeId])
        : s.locked;
  const mine = territoryStyleFor(colors).mine;

  return (
    <PressableScale
      accessibilityRole="radio"
      accessibilityState={{ checked: skin.selected, disabled: !skin.unlocked || busy }}
      accessibilityLabel={state ? s.skinRow(name, state) : name}
      disabled={!skin.unlocked || busy}
      onPress={onChoose}
      style={[styles.row, skin.selected && styles.selected]}
    >
      <View style={[styles.swatch, { borderColor: mine.color }]}>
        <View
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: mine.color, opacity: mine.fillOpacity },
          ]}
        />
        {skin.id === 'plain' ? null : (
          <Image
            source={skinTiles[skin.id][scheme]}
            resizeMode="repeat"
            style={StyleSheet.absoluteFill}
          />
        )}
      </View>
      <View style={styles.text}>
        <AppText variant="bodyStrong">{name}</AppText>
        {state ? <AppText variant="caption">{state}</AppText> : null}
      </View>
      <Icon
        name={
          skin.selected
            ? { ios: 'largecircle.fill.circle', android: 'radio_button_checked' }
            : skin.unlocked
              ? { ios: 'circle', android: 'radio_button_unchecked' }
              : { ios: 'lock', android: 'lock' }
        }
        size={22}
        tintColor={skin.selected ? colors.secondaryText : colors.textMuted}
      />
    </PressableScale>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    row: {
      ...cardStyle(colors),
      minHeight: touch.min,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
    },
    // Marigold edge plus the filled radio: selection never relies on colour alone.
    selected: { borderColor: colors.secondaryText, borderWidth: 1.5 },
    swatch: {
      width: touch.min,
      height: touch.min,
      borderRadius: radius.sm,
      borderWidth: 2,
      overflow: 'hidden',
    },
    text: { flex: 1, gap: spacing.xs },
  }),
);
