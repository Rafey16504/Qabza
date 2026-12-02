import type { ActivityType } from '@qabza/shared';

import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { activityTypeIcons } from '@/features/activity/ActivityTypePicker';
import { useStrings } from '@/i18n';

const types: readonly ActivityType[] = ['walk', 'run', 'cycle'];

/** Which activity a planned route is for (it sets the path profile and the corridor width). */
export function RouteTypePicker({
  value,
  onChange,
}: {
  value: ActivityType;
  onChange: (type: ActivityType) => void;
}) {
  const t = useStrings();
  return (
    <SegmentedControl
      label={t.routes.activityType}
      value={value}
      onChange={onChange}
      segments={types.map((type) => ({
        value: type,
        label: t.activityTypes.label[type],
        icon: activityTypeIcons[type],
      }))}
    />
  );
}
