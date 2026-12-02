import { useLocalSearchParams } from 'expo-router';

import { toBoard } from '@/features/social/leaderboardApi';
import { LeaderboardScreen } from '@/features/social/LeaderboardScreen';

export default function LeaderboardsRoute() {
  const { board } = useLocalSearchParams<{ board?: string }>();
  return <LeaderboardScreen initialBoard={toBoard(board)} />;
}
