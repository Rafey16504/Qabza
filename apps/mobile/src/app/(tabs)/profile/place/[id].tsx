import { useLocalSearchParams } from 'expo-router';

import { PlaceLeaderboardScreen } from '@/features/social/PlaceLeaderboardScreen';

export default function PlaceRoute() {
  const { id, name, board } = useLocalSearchParams<{ id: string; name?: string; board?: string }>();
  return (
    <PlaceLeaderboardScreen
      placeId={id}
      name={name ?? ''}
      initialBoard={board === 'held' ? 'held' : 'week'}
    />
  );
}
