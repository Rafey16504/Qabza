import { RoundButton, roundButtonSizePt } from '@/components/ui/RoundButton';
import { useStrings } from '@/i18n';

interface RecenterButtonProps {
  /** Already following the player: shown filled, and announced as selected. */
  active: boolean;
  onPress: () => void;
}

export const recenterButtonSizePt = roundButtonSizePt;

export function RecenterButton({ active, onPress }: RecenterButtonProps) {
  const t = useStrings();
  return (
    <RoundButton
      icon={{
        ios: active ? 'location.fill' : 'location',
        android: active ? 'my_location' : 'location_searching',
      }}
      accessibilityLabel={t.map.recenter}
      active={active}
      onPress={onPress}
    />
  );
}
