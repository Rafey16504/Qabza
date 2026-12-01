import { privacyZoneRadiiM } from '@qabza/shared';

import { ChipGroup } from '@/components/ui/ChipGroup';
import { useStrings } from '@/i18n';

import { formatZoneRadius } from './zoneFormat';

interface RadiusPickerProps {
  value: number;
  onChange: (radiusM: number) => void;
}

/** The zone sizes the app offers, as a radio group. */
export function RadiusPicker({ value, onChange }: RadiusPickerProps) {
  const t = useStrings();
  return (
    <ChipGroup
      label={t.privacy.sizeLabel}
      options={privacyZoneRadiiM.map((radiusM) => ({
        value: radiusM,
        label: formatZoneRadius(radiusM, t.units),
      }))}
      value={value}
      onChange={onChange}
    />
  );
}
