import type { Ref } from 'react';
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select';
import type { TimeBoxChoice } from '../time-box-choices/time-box-choices';

type TimeBoxSelectProps = {
  label: string;
  value: string;
  choices: TimeBoxChoice[];
  onChange: (value: string) => void;
  onBlur: (() => void) | undefined;
  invalid: boolean | undefined;
  describedBy: string | undefined;
  disabled?: boolean;
  selectRef?: Ref<HTMLSelectElement> | undefined;
};

export function TimeBoxSelect({
  label,
  value,
  choices,
  onChange,
  onBlur,
  invalid,
  describedBy,
  disabled,
  selectRef,
}: TimeBoxSelectProps) {
  return (
    <NativeSelect
      ref={selectRef}
      className="w-16 shrink-0 [&_[data-slot=native-select-icon]]:hidden [&_select]:h-10 [&_select]:border-0 [&_select]:bg-transparent [&_select]:px-2 [&_select]:pr-2 [&_select]:text-xl [&_select]:font-semibold [&_select]:tabular-nums [&_select]:ring-0 [&_select]:focus-visible:border-0 [&_select]:focus-visible:ring-0 [&_select]:aria-invalid:ring-0 dark:[&_select]:bg-transparent"
      aria-label={label}
      aria-invalid={invalid}
      aria-describedby={describedBy}
      disabled={disabled}
      onBlur={onBlur}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    >
      {choices.map((choice) => (
        <NativeSelectOption key={choice.value} value={choice.value} disabled={choice.disabled}>
          {choice.label}
        </NativeSelectOption>
      ))}
    </NativeSelect>
  );
}
