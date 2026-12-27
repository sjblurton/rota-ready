import type { KeyboardEventHandler, Ref } from 'react';
import { NativeSelect } from '@/components/native-select/native-select';
import { NativeSelectOption } from '@/shadcn/components/ui/native-select';
import type { TimeBoxChoice } from '../time-box-choices/time-box-choices';

type TimeBoxSelectProps = {
  label: string;
  value: string;
  choices: TimeBoxChoice[];
  onChange: (value: string) => void;
  onBlur: (() => void) | undefined;
  onKeyDown?: KeyboardEventHandler<HTMLSelectElement>;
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
  onKeyDown,
  invalid,
  describedBy,
  disabled,
  selectRef,
}: TimeBoxSelectProps) {
  return (
    <NativeSelect
      ref={selectRef}
      look="time-box"
      aria-label={label}
      aria-invalid={invalid}
      aria-describedby={describedBy}
      disabled={disabled}
      onBlur={onBlur}
      onKeyDown={onKeyDown}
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
