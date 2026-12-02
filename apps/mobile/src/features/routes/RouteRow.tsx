import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { cardStyle } from '@/components/ui/Card';
import { FormError } from '@/components/ui/FormError';
import { Tag } from '@/components/ui/Tag';
import { PressableScale } from '@/components/ui/PressableScale';
import { RenameField } from '@/components/ui/RenameField';
import { formatTotalDistance } from '@/features/history/historyFormat';
import { useStrings } from '@/i18n';
import { logCode } from '@/lib/logCode';
import { supabase } from '@/lib/supabase';
import { makeStyles, spacing, touch } from '@/theme';

import { followRoute } from './followedRoute';
import { deleteRoute, renameRoute, type SavedRoute } from './routesApi';

interface RouteRowProps {
  route: SavedRoute;
  selected: boolean;
  followed: boolean;
  onSelect: () => void;
  onRenamed: (name: string) => void;
  onDeleted: () => void;
}

/** One saved route: name, distance, loop and paths tags. Selected, it shows Follow, Rename and Delete. */
export function RouteRow({
  route,
  selected,
  followed,
  onSelect,
  onRenamed,
  onDeleted,
}: RouteRowProps) {
  const styles = useStyles();
  const t = useStrings();
  const [deleting, setDeleting] = useState(false);
  const [deleteFailed, setDeleteFailed] = useState(false);
  const distance = formatTotalDistance(route.distanceM, t.units);
  const kind = route.snapped ? t.routes.snapped : t.routes.straight;

  const confirmDelete = () => {
    Alert.alert(t.routes.deleteTitle, t.routes.deleteBody(route.name), [
      { text: t.common.cancel, style: 'cancel' },
      {
        text: t.routes.delete,
        style: 'destructive',
        onPress: () => {
          setDeleting(true);
          setDeleteFailed(false);
          deleteRoute(supabase, route.id).then(
            () => {
              if (followed) followRoute(null);
              onDeleted();
            },
            (failure: unknown) => {
              logCode('Route delete failed', failure);
              setDeleting(false);
              setDeleteFailed(true);
            },
          );
        },
      },
    ]);
  };

  return (
    <View style={[styles.card, selected && styles.selected]}>
      <PressableScale
        accessibilityRole="button"
        accessibilityState={{ selected }}
        accessibilityLabel={[
          route.name,
          distance,
          route.loopClosed ? t.routes.loopClosed : null,
          kind,
          followed ? t.routes.following : null,
        ]
          .filter(Boolean)
          .join(', ')}
        accessibilityHint={t.routes.selectHint}
        onPress={onSelect}
        style={styles.summary}
      >
        <AppText variant="bodyStrong">{route.name}</AppText>
        <AppText variant="metric">{distance}</AppText>
        <View style={styles.tags}>
          {route.loopClosed && (
            <Tag
              label={t.routes.loopClosed}
              icon={{ ios: 'arrow.triangle.2.circlepath', android: 'all_inclusive' }}
            />
          )}
          <AppText variant="label">{followed ? `${kind} · ${t.routes.following}` : kind}</AppText>
        </View>
      </PressableScale>
      {selected && (
        <View style={styles.actions}>
          <Button
            label={followed ? t.routes.stopFollowing : t.routes.follow}
            variant={followed ? 'secondary' : 'primary'}
            accessibilityHint={followed ? undefined : t.routes.followHint}
            onPress={() => {
              if (followed) {
                followRoute(null);
                return;
              }
              followRoute(route);
              router.navigate('/record');
            }}
          />
          <RenameField
            name={route.name}
            onSave={(name) => renameRoute(supabase, route.id, name)}
            onRenamed={onRenamed}
          />
          <FormError message={deleteFailed ? t.routes.deleteFailed : null} />
          <View style={styles.start}>
            <Button
              label={t.routes.delete}
              variant="destructive"
              busy={deleting}
              onPress={confirmDelete}
            />
          </View>
        </View>
      )}
    </View>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    card: { ...cardStyle(colors), padding: 0 },
    selected: { borderColor: colors.secondaryText, borderWidth: 1.5 },
    summary: { gap: spacing.xs, padding: spacing.lg, minHeight: touch.regular },
    tags: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
    actions: { gap: spacing.md, paddingHorizontal: spacing.lg, paddingBottom: spacing.lg },
    start: { flexDirection: 'row' },
  }),
);
