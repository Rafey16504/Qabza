import { activityTypeSchema } from '@qabza/shared';

import { PlaceholderScreen } from '@/components/ui/PlaceholderScreen';

const activityTypes = activityTypeSchema.options.join(', ');

export default function RecordScreen() {
  return (
    <PlaceholderScreen
      title="Record"
      body={`Activity recording (${activityTypes}) arrives in step 6.`}
    />
  );
}
