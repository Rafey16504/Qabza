import { useState, useSyncExternalStore } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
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

function describe(result: CaptureResult): string[] {
  if (result.status === 'failed') {
    return ["We couldn't work out the territory for this activity, so it hasn't claimed anything."];
  }
  const reasons = result.flags.map(flagReason);
  if (result.coveredM2 === 0) {
    return reasons.length > 0
      ? ['No territory this time.', ...reasons]
      : ['No territory this time: the GPS trail was too rough to count.'];
  }
  const lines = [
    `Covered ${formatArea(result.coveredM2)}`,
    `New territory: ${formatArea(result.newM2)}`,
  ];
  if (result.takenM2 > 0) lines.push(`Taken from other players: ${formatArea(result.takenM2)}`);
  if (result.tooLateM2 > 0) {
    lines.push(`${formatArea(result.tooLateM2)} stayed with players who were there more recently`);
  }
  if (result.loopAreaM2 > 0) lines.push(`Loops enclosed ${formatArea(result.loopAreaM2)}`);
  return [...lines, ...reasons];
}

/** After upload: "working it out" until the server's capture result arrives, then what this activity claimed. */
export function CaptureResultLine({ activityId }: { activityId: string }) {
  const { colors } = useTheme();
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
        <AppText variant="label">Working out your territory…</AppText>
      </View>
    );
  }

  const claimed = claimedArea(result);
  return (
    <View accessibilityLiveRegion="polite" style={styles.wrap}>
      {claimed > 0 && <ClaimMoment claimedM2={claimed} live={waitedForResult} />}
      {describe(result).map((line, i) => (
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
