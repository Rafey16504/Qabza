import { SymbolView } from 'expo-symbols';
import { StyleSheet, Text, View } from 'react-native';

/**
 * Honest status while recording: no fix for a while. Icon + words (not colour alone); dark text on amber clears
 * 4.5:1 over any map. The haptic and screen-reader announcement come from ActivityProvider.
 */
export function GpsLostBanner() {
  return (
    <View accessibilityRole="alert" accessibilityLiveRegion="assertive" style={styles.banner}>
      <SymbolView
        name={{ ios: 'location.slash.fill', android: 'location_disabled' }}
        size={24}
        tintColor={ink}
      />
      <View style={styles.text}>
        <Text style={styles.title}>GPS lost</Text>
        <Text style={styles.body}>
          No location for a while. This stretch won&apos;t count until the signal comes back.
        </Text>
      </View>
    </View>
  );
}

const ink = '#2B1700';

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 16,
    borderCurve: 'continuous',
    backgroundColor: '#FFC94D',
    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.25)',
  },
  text: { flex: 1, gap: 2 },
  title: { color: ink, fontSize: 18, fontWeight: '700' },
  body: { color: ink, fontSize: 15, lineHeight: 20 },
});
