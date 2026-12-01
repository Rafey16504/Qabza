import { BulletList } from '@/components/ui/BulletList';
import { Button } from '@/components/ui/Button';
import { FormScreen } from '@/components/ui/FormScreen';

interface BackgroundRationaleProps {
  busy: boolean;
  onContinue: () => void;
  onNotNow: () => void;
}

const allowLabel = process.env.EXPO_OS === 'ios' ? 'Always' : 'Allow all the time';

const points = [
  'Qabza records your route only while an activity is running, and shows that it is recording the whole time.',
  `Choosing "${allowLabel}" keeps recording reliable when your phone is locked in a pocket.`,
  'If you say no, recording still works while the Qabza notification is showing, but some phones may stop it to save battery.',
  'Your route is private. Other players only ever see the territory you claim.',
];

/** Shown once, before the first activity, ahead of the system's background-location prompt. */
export function BackgroundRationale({ busy, onContinue, onNotNow }: BackgroundRationaleProps) {
  return (
    <FormScreen title="Keep recording with the screen off?">
      <BulletList items={points} />
      <Button label="Continue" busy={busy} onPress={onContinue} />
      <Button label="Not now" variant="secondary" disabled={busy} onPress={onNotNow} />
    </FormScreen>
  );
}
