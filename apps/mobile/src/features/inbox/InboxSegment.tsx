import { useState, type ReactElement } from 'react';
import { ActivityIndicator, RefreshControl, SectionList, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { FormError } from '@/components/ui/FormError';
import { LoadProblem } from '@/components/ui/LoadProblem';
import { SectionHeader } from '@/components/ui/SectionHeader';
import type { WaitingUpload } from '@/features/activity/uploadStore';
import type { SkippedImport } from '@/features/sync/importStore';
import { useStrings } from '@/i18n';
import { useTabBarInset } from '@/features/navigation/useTabBarInset';
import { makeStyles, spacing, useTheme } from '@/theme';

import type { InboxItem } from './inboxApi';
import { InboxRow } from './InboxRow';
import { SkippedImportRow } from './SkippedImportRow';
import type { Inbox } from './useInbox';
import { WaitingUploadRow } from './WaitingUploadRow';

type Entry =
  | { kind: 'waiting'; upload: WaitingUpload }
  | { kind: 'import'; skipped: SkippedImport }
  | { kind: 'item'; item: InboxItem };

const entryKey = (entry: Entry): string =>
  entry.kind === 'waiting'
    ? entry.upload.id
    : entry.kind === 'import'
      ? `import-${entry.skipped.recordId}`
      : entry.item.id;

/** Profile → Inbox: uploads still on this phone, watch workouts not added, then activities that earned nothing. */
export function InboxSegment({ header, inbox }: { header?: ReactElement; inbox: Inbox }) {
  const tabBarInset = useTabBarInset();
  const { colors } = useTheme();
  const styles = useStyles();
  const t = useStrings();
  const [nowMs] = useState(() => Date.now());

  const sections = [
    {
      key: 'waiting',
      title: t.inbox.onPhoneTitle,
      intro: t.inbox.onPhoneIntro,
      data: inbox.waiting.map((upload): Entry => ({ kind: 'waiting', upload })),
    },
    {
      key: 'imports',
      title: t.inbox.importsTitle,
      intro: t.inbox.importsIntro,
      data: inbox.imports.map((skipped): Entry => ({ kind: 'import', skipped })),
    },
    {
      key: 'items',
      title: t.inbox.earnedNothingTitle,
      intro: t.inbox.earnedNothingIntro,
      data: inbox.items.map((item): Entry => ({ kind: 'item', item })),
    },
  ].filter((section) => section.data.length > 0);

  return (
    <SectionList
      contentInsetAdjustmentBehavior="automatic"
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingBottom: tabBarInset + spacing.xxl }]}
      sections={sections}
      stickySectionHeadersEnabled={false}
      keyExtractor={entryKey}
      renderSectionHeader={({ section }) => (
        <View style={styles.sectionHeader}>
          <SectionHeader
            title={section.title}
            intro={section.intro}
            trailing={
              section.key === 'items' && inbox.items.length > 1 ? (
                <Button label={t.inbox.dismissAll} variant="secondary" onPress={inbox.dismissAll} />
              ) : section.key === 'imports' && inbox.imports.length > 1 ? (
                <Button
                  label={t.inbox.dismissAll}
                  variant="secondary"
                  onPress={() => {
                    inbox.dismissImports(inbox.imports.map((row) => row.recordId));
                  }}
                />
              ) : undefined
            }
          />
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
        ) : entry.kind === 'import' ? (
          <SkippedImportRow
            skipped={entry.skipped}
            nowMs={nowMs}
            onDismiss={(recordId) => {
              inbox.dismissImports([recordId]);
            }}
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
          <FormError message={inbox.actionError ? t.inbox[inbox.actionError] : null} />
          <LoadProblem
            failed={inbox.failed && !inbox.actionError}
            message={t.inbox.loadFailed}
            onRetry={() => {
              inbox.refresh();
            }}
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
    sectionHeader: { paddingTop: spacing.lg, paddingBottom: spacing.md },
    spinner: { paddingVertical: spacing.xl },
    emptyText: { color: colors.textMuted },
  }),
);
