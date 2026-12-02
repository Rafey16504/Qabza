import { useLocalSearchParams } from 'expo-router';

import { toBoard } from '@/features/social/leaderboardApi';
import { PlaceLeaderboardScreen } from '@/features/social/PlaceLeaderboardScreen';

export default function PlaceRoute() {
  const { id, name, board } = useLocalSearchParams<{ id: string; name?: string; board?: string }>();
  return <PlaceLeaderboardScreen placeId={id} name={name ?? ''} initialBoard={toBoard(board)} />;
}
