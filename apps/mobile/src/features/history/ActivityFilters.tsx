import { activityNameMaxLength, activityTypeSchema, type ActivityType } from '@qabza/shared';
import { StyleSheet, View } from 'react-native';

import { ChipGroup } from '@/components/ui/ChipGroup';
import { TextField } from '@/components/ui/TextField';
import { useStrings } from '@/i18n';
import { spacing } from '@/theme';

import { activityPeriods, type ActivityPeriod } from './activityPeriod';

export interface ActivityFilterInput {
  search: string;
  type: ActivityType | 'all';
  period: ActivityPeriod;
}

export const emptyFilterInput: ActivityFilterInput = { search: '', type: 'all', period: 'any' };

interface ActivityFiltersProps {
  value: ActivityFilterInput;
  onChange: (value: ActivityFilterInput) => void;
}

/** Name search plus type and period chips over the Activities list. */
export function ActivityFilters({ value, onChange }: ActivityFiltersProps) {
  const t = useStrings();
  const f = t.activityFilter;
  return (
    <View style={styles.filters}>
      <TextField
        label={f.searchLabel}
        value={value.search}
        onChangeText={(search) => {
          onChange({ ...value, search });
        }}
        maxLength={activityNameMaxLength}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        clearButtonMode="while-editing"
      />
      <ChipGroup
        label={f.typeLabel}
        options={[
          { value: 'all', label: f.all },
          ...activityTypeSchema.options.map((type) => ({
            value: type,
            label: t.activityTypes.label[type],
          })),
        ]}
        value={value.type}
        onChange={(type) => {
          onChange({ ...value, type });
        }}
      />
      <ChipGroup
        label={f.periodLabel}
        options={activityPeriods.map((period) => ({ value: period, label: f.period[period] }))}
        value={value.period}
        onChange={(period) => {
          onChange({ ...value, period });
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  filters: { gap: spacing.md },
});
