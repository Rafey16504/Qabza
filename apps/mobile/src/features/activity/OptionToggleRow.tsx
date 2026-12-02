import { ToggleRow } from '@/components/ui/ToggleRow';

import { setRecordOption, type RecordOptions } from './recordOptions';

interface OptionToggleRowProps {
  option: keyof RecordOptions;
  label: string;
  body: string;
  options: RecordOptions;
}

/** One on/off Record option, saved on the phone as soon as it changes. */
export function OptionToggleRow({ option, label, body, options }: OptionToggleRowProps) {
  return (
    <ToggleRow
      label={label}
      body={body}
      value={options[option]}
      onChange={(value) => {
        setRecordOption(option, value);
      }}
    />
  );
}
