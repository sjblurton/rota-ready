import type { Ref } from 'react';
import { useTranslation } from 'react-i18next';
import {
  timeAfterHourChange,
  timeAfterHourTyped,
  timeAfterMinutesChange,
  timeBoxChoices,
} from './time-box-choices/time-box-choices';
import type { MarkOf } from './time-box-parts/time-box-parts';
import { TimeBoxSelect } from './time-box-select/time-box-select';
import { useHourTyping } from './use-hour-typing/use-hour-typing';

type TimeBoxField = {
  value: string;
  onChange: (time: string) => void;
  onBlur?: (() => void) | undefined;
  ref?: Ref<HTMLSelectElement> | undefined;
};

type TimeBoxProps = {
  label: string;
  field: TimeBoxField;
  markOf?: MarkOf | undefined;
  runsFrom?: string | undefined;
  invalid?: boolean | undefined;
  describedBy?: string | undefined;
};

export function TimeBox({ label, field, markOf, runsFrom, invalid, describedBy }: TimeBoxProps) {
  const { t } = useTranslation();
  const picked = { time: field.value, runsFrom, markOf };
  const { hour, minutes } = timeBoxChoices({ ...picked, t });
  const typing = useHourTyping((typed) => {
    const time = timeAfterHourTyped({ ...picked, hour: typed, choices: hour.choices });
    if (time !== null) {
      field.onChange(time);
    }
  });

  return (
    <div className="flex">
      <div
        role="group"
        aria-label={label}
        className="flex h-11 max-lg:h-12 w-fit max-w-full items-center rounded-lg border border-input px-1 tabular-nums focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 has-[select[aria-invalid=true]]:border-destructive"
      >
        <TimeBoxSelect
          selectRef={field.ref}
          label={t('timeBox.hour', { name: label })}
          value={hour.value}
          choices={hour.choices}
          onChange={(value) => {
            typing.discard();
            field.onChange(timeAfterHourChange({ ...picked, value }));
          }}
          onBlur={() => {
            typing.save();
            field.onBlur?.();
          }}
          onKeyDown={typing.type}
          invalid={invalid}
          describedBy={describedBy}
        />
        <span aria-hidden="true" className="text-xl font-semibold">
          :
        </span>
        <TimeBoxSelect
          label={t('timeBox.minutes', { name: label })}
          value={minutes.value}
          choices={minutes.choices}
          disabled={minutes.disabled}
          onChange={(value) => field.onChange(timeAfterMinutesChange({ time: field.value, minutes: value }))}
          onBlur={field.onBlur}
          invalid={invalid}
          describedBy={describedBy}
        />
      </div>
    </div>
  );
}
