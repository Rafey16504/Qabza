import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { FormError } from '@/components/ui/FormError';
import { LoadProblem } from '@/components/ui/LoadProblem';
import { useStrings } from '@/i18n';
import { makeStyles, spacing, useTheme } from '@/theme';

import { BadgeTile } from './BadgeTile';
import { SkinOption } from './SkinOption';
import { useBadges } from './useBadges';

/** Profile → Badges and skins: every badge with progress, and the territory skin picker (unlocked by badges). */
export function BadgesScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  const t = useStrings();
  const s = t.seasons;
  const { badges, skins, failed, refresh, choosing, chooseFailed, choose } = useBadges();

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          tintColor={colors.accent}
          colors={[colors.accent]}
          progressBackgroundColor={colors.surfaceRaised}
          refreshing={false}
          onRefresh={refresh}
        />
      }
    >
      <LoadProblem failed={failed} message={s.badgesFailed} onRetry={refresh} />
      {!skins && !failed && (
        <ActivityIndicator color={colors.accent} accessibilityLabel={s.badgesLoading} />
      )}
      <View style={styles.section}>
        <AppText variant="heading" accessibilityRole="header">
          {s.skins}
        </AppText>
        <AppText variant="caption">{s.skinsIntro}</AppText>
        <FormError message={chooseFailed ? s.skinFailed : null} />
        <View accessibilityRole="radiogroup" accessibilityLabel={s.skins} style={styles.list}>
          {skins?.map((skin) => (
            <SkinOption
              key={skin.id}
              skin={skin}
              busy={choosing !== null}
              onChoose={() => {
                if (!skin.selected) choose(skin.id);
              }}
            />
          ))}
        </View>
      </View>
      <View style={styles.section}>
        <AppText variant="heading" accessibilityRole="header">
          {s.badges}
        </AppText>
        <View style={styles.grid}>
          {badges?.map((badge) => (
            <BadgeTile key={badge.id} badge={badge} />
          ))}
        </View>
      </View>
    </ScrollView>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    screen: { backgroundColor: colors.background },
    content: { gap: spacing.xl, padding: spacing.lg, paddingBottom: spacing.xxl },
    section: { gap: spacing.md },
    list: { gap: spacing.sm },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  }),
);
