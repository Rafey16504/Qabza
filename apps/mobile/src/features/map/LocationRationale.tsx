import { useTheme } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { FormScreen } from '@/components/ui/FormScreen';

interface LocationRationaleProps {
  /** 'blocked' means the system won't prompt again, so the only way on is the settings app. */
  blocked: boolean;
  onAllow: () => void;
  onOpenSettings: () => void;
  onNotNow: () => void;
}

const points = [
  'Qabza uses your location to show where you are on the map.',
  'Only while the app is open. Recording in the background is a separate choice you make later.',
  'Other players never see where you are. They only see the territory you have claimed.',
];

export function LocationRationale({
  blocked,
  onAllow,
  onOpenSettings,
  onNotNow,
}: LocationRationaleProps) {
  const { colors } = useTheme();
  return (
    <FormScreen title="Show your location on the map?">
      <View style={styles.points}>
        {points.map((point) => (
          <Text key={point} style={[styles.point, { color: colors.text }]}>
            {`•  ${point}`}
          </Text>
        ))}
      </View>
      {blocked ? (
        <>
          <Text style={[styles.point, { color: colors.text }]}>
            Location is turned off for Qabza. Open Settings, choose Location, and pick &quot;While
            using the app&quot;.
          </Text>
          <Button label="Open settings" onPress={onOpenSettings} />
        </>
      ) : (
        <Button label="Allow location" onPress={onAllow} />
      )}
      <Button label="Not now" variant="secondary" onPress={onNotNow} />
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  points: { gap: 12 },
  point: { fontSize: 17, lineHeight: 24 },
});
