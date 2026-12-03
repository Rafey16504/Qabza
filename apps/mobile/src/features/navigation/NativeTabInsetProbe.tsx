import { useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-screens/experimental';

/**
 * iOS only: reports how much of a tab screen's bottom the system tab bar and the home indicator cover. That is UIKit's
 * safe area of the tab, which react-native-safe-area-context's window insets don't include. Scroll views get it on
 * their own (automatic content insets); views floating over a full-screen map need the number. Invisible.
 */
export function NativeTabInsetProbe({ onInset }: { onInset: (pt: number) => void }) {
  const heightsRef = useRef({ outer: -1, inner: -1 });
  const report = (which: 'outer' | 'inner', height: number) => {
    heightsRef.current[which] = height;
    const { outer, inner } = heightsRef.current;
    if (outer >= 0 && inner >= 0) onInset(Math.max(0, outer - inner));
  };
  return (
    <View
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      onLayout={(event) => {
        report('outer', event.nativeEvent.layout.height);
      }}
    >
      <SafeAreaView edges={{ bottom: true }} style={styles.fill}>
        <View
          style={styles.fill}
          onLayout={(event) => {
            report('inner', event.nativeEvent.layout.height);
          }}
        />
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
