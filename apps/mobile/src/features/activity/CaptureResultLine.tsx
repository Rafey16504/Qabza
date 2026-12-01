import { useTheme } from 'expo-router';
import { useSyncExternalStore } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { formatArea } from '@/lib/formatArea';

import { flagReason } from './activityFlags';
import type { CaptureResult } from './captureApi';
import { getServerActivityId, subscribeUploads } from './uploadQueue';
import { useCaptureResult } from './useCaptureResult';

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
  if (serverId === null) return null;

  return (
    <View accessibilityLiveRegion="polite" style={styles.wrap}>
      {result === null ? (
        <View style={styles.row}>
          <ActivityIndicator color={colors.text} />
          <Text style={[styles.text, { color: colors.text }]}>Working out your territory…</Text>
        </View>
      ) : (
        describe(result).map((line, i) => (
          <Text
            key={line}
            accessibilityRole={i === 0 ? 'summary' : undefined}
            style={[styles.text, i === 0 && styles.lead, { color: colors.text }]}
          >
            {line}
          </Text>
        ))
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 4 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  text: { flexShrink: 1, fontSize: 15, lineHeight: 21, textAlign: 'center' },
  lead: { fontSize: 17, fontWeight: '600' },
});
