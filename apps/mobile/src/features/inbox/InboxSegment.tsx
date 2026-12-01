import { useState, type ReactElement } from 'react';
import { ActivityIndicator, RefreshControl, SectionList, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { FormError } from '@/components/ui/FormError';
import type { WaitingUpload } from '@/features/activity/uploadStore';
import { useStrings } from '@/i18n';
import { makeStyles, spacing, useTheme } from '@/theme';

import type { InboxItem } from './inboxApi';
import { InboxRow } from './InboxRow';
import type { Inbox } from './useInbox';
import { WaitingUploadRow } from './WaitingUploadRow';

type Entry = { kind: 'waiting'; upload: WaitingUpload } | { kind: 'item'; item: InboxItem };

/** Profile → Inbox: uploads still on this phone, then activities that earned nothing and why. */
export function InboxSegment({ header, inbox }: { header: ReactElement; inbox: Inbox }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const t = useStrings();
  const [nowMs] = useState(() => Date.now());

  const sections = [
    {
      key: 'waiting',
      title: t.inbox.onPhoneTitle,
      data: inbox.waiting.map((upload): Entry => ({ kind: 'waiting', upload })),
    },
    {
      key: 'items',
      title: t.inbox.earnedNothingTitle,
      data: inbox.items.map((item): Entry => ({ kind: 'item', item })),
    },
  ].filter((section) => section.data.length > 0);

  return (
    <SectionList
      contentInsetAdjustmentBehavior="automatic"
      style={styles.screen}
      contentContainerStyle={styles.content}
      sections={sections}
      stickySectionHeadersEnabled={false}
      keyExtractor={(entry) => (entry.kind === 'waiting' ? entry.upload.id : entry.item.id)}
      renderSectionHeader={({ section }) => (
        <View style={styles.sectionHeader}>
          <AppText variant="overline" accessibilityRole="header" style={styles.sectionTitle}>
            {section.title}
          </AppText>
          {section.key === 'items' && inbox.items.length > 1 ? (
            <Button label={t.inbox.dismissAll} variant="secondary" onPress={inbox.dismissAll} />
          ) : null}
        </View>
      )}
      renderItem={({ item: entry }) =>
        entry.kind === 'waiting' ? (
          <WaitingUploadRow
            upload={entry.upload}
            nowMs={nowMs}
            onUploadNow={inbox.uploadNow}
            onRemove={inbox.removeFromPhone}
          />
        ) : (
          <InboxRow item={entry.item} nowMs={nowMs} onDismiss={inbox.dismiss} />
        )
      }
      ItemSeparatorComponent={Separator}
      refreshControl={
        <RefreshControl
          tintColor={colors.accent}
          colors={[colors.accent]}
          progressBackgroundColor={colors.surfaceRaised}
          refreshing={inbox.refreshing}
          onRefresh={() => {
            inbox.refresh(true);
          }}
        />
      }
      ListHeaderComponent={
        <View style={styles.header}>
          {header}
          <FormError
            message={
              inbox.actionError
                ? t.inbox[inbox.actionError]
                : inbox.failed
                  ? t.inbox.loadFailed
                  : null
            }
          />
        </View>
      }
      ListEmptyComponent={
        inbox.loading ? (
          <ActivityIndicator
            color={colors.accent}
            accessibilityLabel={t.inbox.loading}
            style={styles.spinner}
          />
        ) : inbox.failed ? undefined : (
          <AppText accessibilityLiveRegion="polite" style={styles.emptyText}>
            {t.inbox.empty}
          </AppText>
        )
      }
    />
  );
}

function Separator() {
  return <View style={separatorStyle.gap} />;
}

const separatorStyle = StyleSheet.create({ gap: { height: spacing.md } });

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    screen: { backgroundColor: colors.background },
    content: { padding: spacing.lg, paddingBottom: spacing.xxl },
    header: { gap: spacing.lg, paddingBottom: spacing.sm },
    sectionHeader: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
      paddingTop: spacing.lg,
      paddingBottom: spacing.md,
    },
    sectionTitle: { flexShrink: 1 },
    spinner: { paddingVertical: spacing.xl },
    emptyText: { color: colors.textMuted },
  }),
);
