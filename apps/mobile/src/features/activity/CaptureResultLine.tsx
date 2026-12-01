import { useState, useSyncExternalStore } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { useStrings, type Strings } from '@/i18n';
import { formatArea } from '@/lib/formatArea';
import { spacing, useTheme } from '@/theme';

import { flagReason } from './activityFlags';
import type { CaptureResult } from './captureApi';
import { ClaimMoment } from './ClaimMoment';
import { getServerActivityId, subscribeUploads } from './uploadQueue';
import { useCaptureResult } from './useCaptureResult';

/** Area that became the player's (new + taken), or 0 when the activity claimed nothing. */
export function claimedArea(result: CaptureResult): number {
  return result.status === 'failed' ? 0 : result.newM2 + result.takenM2;
}

function describe(result: CaptureResult, t: Strings): string[] {
  const s = t.summary;
  if (result.status === 'failed') return [s.captureFailed];
  const reasons = result.flags.map((flag) => flagReason(flag, t));
  if (result.coveredM2 === 0) {
    return reasons.length > 0 ? [s.noTerritory, ...reasons] : [s.tooRough];
  }
  const area = (m2: number) => formatArea(m2, t.units);
  const lines = [s.covered(area(result.coveredM2)), s.newTerritory(area(result.newM2))];
  if (result.takenM2 > 0) lines.push(s.taken(area(result.takenM2)));
  if (result.tooLateM2 > 0) lines.push(s.tooLate(area(result.tooLateM2)));
  if (result.loopAreaM2 > 0) lines.push(s.loops(area(result.loopAreaM2)));
  return [...lines, ...reasons];
}

/** After upload: "working it out" until the server's capture result arrives, then what this activity claimed. */
export function CaptureResultLine({ activityId }: { activityId: string }) {
  const { colors } = useTheme();
  const t = useStrings();
  const serverId = useSyncExternalStore(
    subscribeUploads,
    () => getServerActivityId(activityId) ?? null,
  );
  const result = useCaptureResult(serverId);
  // Only a result that arrives while this summary is open gets the claim motion and haptic.
  const [waitedForResult] = useState(result === null);
  if (serverId === null) return null;

  if (result === null) {
    return (
      <View accessibilityLiveRegion="polite" style={styles.row}>
        <ActivityIndicator color={colors.accent} />
        <AppText variant="label">{t.summary.working}</AppText>
      </View>
    );
  }

  const claimed = claimedArea(result);
  return (
    <View accessibilityLiveRegion="polite" style={styles.wrap}>
      {claimed > 0 && <ClaimMoment claimedM2={claimed} live={waitedForResult} />}
      {describe(result, t).map((line, i) => (
        <AppText
          key={line}
          variant={i === 0 && claimed === 0 ? 'bodyStrong' : 'label'}
          style={styles.text}
        >
          {line}
        </AppText>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  text: { flexShrink: 1, textAlign: 'center' },
});
