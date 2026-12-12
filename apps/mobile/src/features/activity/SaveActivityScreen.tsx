import { activityNameMaxLength, activityNoteMaxLength } from '@qabza/shared';
import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { FormError } from '@/components/ui/FormError';
import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { TextField } from '@/components/ui/TextField';
import { TextLink } from '@/components/ui/TextLink';
import { boundsOf } from '@/features/map/mapBounds';
import { QabzaMap } from '@/features/map/QabzaMap';
import { useStrings } from '@/i18n';
import { useOnline } from '@/lib/network';
import { makeStyles, radius, spacing, touch, useTheme } from '@/theme';

import { useActivity } from './activityContext';
import { autoName } from './autoName';
import { ClaimEstimateHero } from './ClaimEstimateHero';
import { closingLinks } from './closingLinks';
import { LiveStats } from './LiveStats';
import { LoopClosedChip } from './LoopClosedChip';
import { recorderConfig } from './recorderConfig';
import { trailLines } from './trailJoin';

/**
 * After hold-to-finish: the activity is paused here until the player saves it (name suggested from the time of day
 * and type, in their language; optional private note) or resumes. The trail is shown over the map, the claim estimate
 * is the big number. Nothing is uploaded before Save; Discard (asked twice) deletes the recording from the phone.
 */
export function SaveActivityScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
  const t = useStrings();
  const { height } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const recorder = useActivity();
  const online = useOnline();
  const { activity, busy } = recorder;
  const suggested = activity ? autoName(activity.startedAtMs, activity.type, t) : '';
  const [name, setName] = useState(suggested);
  const [note, setNote] = useState('');
  const trail = useMemo(() => trailLines(recorder.points), [recorder.points]);
  const fitBounds = useMemo(() => boundsOf(trail.flat()), [trail]);
  const links = useMemo(() => closingLinks(trail), [trail]);
  // Hold to finish ends under the finger: taps in the first moment are that finger lifting, not a choice.
  const [tapsOn, setTapsOn] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => {
      setTapsOn(true);
    }, recorderConfig.saveTapGuardMs);
    return () => {
      clearTimeout(timer);
    };
  }, []);
  if (!activity) return null;

  const confirmDiscard = () => {
    Alert.alert(t.save.discardTitle(t.activityTypes.noun[activity.type]), t.save.discardBody, [
      { text: t.save.discardKeep, style: 'cancel' },
      {
        text: t.save.discard,
        style: 'destructive',
        onPress: () => void recorder.discard(),
      },
    ]);
  };

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}>
        <View style={[styles.map, { height: Math.max(220, height * 0.36) }]}>
          <QabzaMap
            showUserLocation={false}
            following={false}
            fitBounds={fitBounds ?? undefined}
            topInset={top + touch.min}
            trail={trail}
            trailLinks={links}
          />
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel={t.record.resume}
            disabled={busy}
            onPress={() => {
              if (tapsOn) void recorder.resume();
            }}
            style={[styles.resume, { top: top + spacing.sm }]}
          >
            <Icon
              name={{ ios: 'play.fill', android: 'play_arrow' }}
              size={20}
              tintColor={colors.text}
            />
            <AppText variant="button">{t.record.resume}</AppText>
          </PressableScale>
          {recorder.closedLoop && (
            // Finishing closed a loop whose gap was still open.
            <View style={[styles.loop, { top: top + spacing.sm + touch.min + spacing.sm }]}>
              <LoopClosedChip key={recorder.closedLoop.id} areaM2={recorder.closedLoop.areaM2} />
            </View>
          )}
        </View>
        <View style={styles.body}>
          <AppText variant="title" accessibilityRole="header" style={styles.center}>
            {t.save.title}
          </AppText>
          <ClaimEstimateHero claim={recorder.claim} ended />
          <TextField
            label={t.save.name}
            value={name}
            onChangeText={setName}
            maxLength={activityNameMaxLength}
            autoCapitalize="sentences"
            returnKeyType="next"
          />
          <LiveStats
            type={activity.type}
            distanceM={recorder.distanceM}
            elapsedMs={recorder.elapsedMs}
            steps={recorder.steps}
          />
          <TextField
            label={t.save.note}
            hint={t.save.noteHint}
            value={note}
            onChangeText={setNote}
            maxLength={activityNoteMaxLength}
            multiline
            numberOfLines={4}
            textAlignVertical="top"
          />
          <FormError message={recorder.error} />
        </View>
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: Math.max(bottom, spacing.lg) }]}>
        {!online && (
          <AppText variant="label" accessibilityLiveRegion="polite" style={styles.offlineNote}>
            {t.offline.saveLater}
          </AppText>
        )}
        <Button
          label={t.save.save}
          size="large"
          busy={busy}
          onPress={() => {
            if (!tapsOn) return;
            const trimmedNote = note.trim();
            void recorder.save({
              // A cleared name falls back to the suggestion: every activity has one.
              name: name.trim() === '' ? suggested : name.trim(),
              note: trimmedNote === '' ? null : trimmedNote,
            });
          }}
        />
        <View style={styles.discard}>
          <TextLink
            label={t.save.discard}
            role="button"
            onPress={() => {
              if (tapsOn && !busy) confirmDiscard();
            }}
          />
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    scroll: { flexGrow: 1 },
    map: { overflow: 'hidden' },
    resume: {
      position: 'absolute',
      start: spacing.lg,
      minHeight: touch.min,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingHorizontal: spacing.lg,
      borderRadius: radius.full,
      backgroundColor: colors.overlay,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
      boxShadow: colors.shadow,
    },
    loop: { position: 'absolute', start: spacing.lg, end: spacing.lg, alignItems: 'flex-start' },
    body: {
      gap: spacing.xl,
      padding: spacing.xl,
      // Under the map, not over it: the Mapbox logo and attribution in its bottom corner must stay visible.
      backgroundColor: colors.background,
    },
    footer: {
      paddingHorizontal: spacing.xl,
      paddingTop: spacing.md,
      backgroundColor: colors.surface,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
    },
    discard: { alignItems: 'center', marginTop: spacing.xs },
    center: { textAlign: 'center' },
    offlineNote: { textAlign: 'center', marginBottom: spacing.sm },
  }),
);
