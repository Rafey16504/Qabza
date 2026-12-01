import { useKeepAwake } from 'expo-keep-awake';

/** Rendered only while recording with "Keep the screen on" chosen; unmounting lets the screen sleep again. */
export function KeepScreenAwake() {
  useKeepAwake('qabza-recording');
  return null;
}
