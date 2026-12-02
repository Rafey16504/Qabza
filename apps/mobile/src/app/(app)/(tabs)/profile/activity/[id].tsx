import { useLocalSearchParams } from 'expo-router';

import { ActivityDetailScreen } from '@/features/history/ActivityDetailScreen';

export default function ActivityRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  // key: a new id is a new screen, so nothing from the previous activity lingers while the next one loads.
  return <ActivityDetailScreen key={id} activityId={id} />;
}
