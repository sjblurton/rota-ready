import type { Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select';
import {
  hoursFrom,
  isNextDay,
  isPickable,
  markOfHour,
  markOfMinutes,
  minutesOfHour,
  minutesToKeep,
  NO_HOUR,
  splitTime,
  type MarkOf,
  type TimeMark,
} from './time-box-parts/time-box-parts';

type TimeBoxProps = {
  name: string;
  value: string;
  onChange: (time: string) => void;
  markOf?: MarkOf | undefined;
  invalid?: boolean | undefined;
  describedBy?: string | undefined;
  runsFromHour?: string | undefined;
  hourRef?: Ref<HTMLSelectElement> | undefined;
  onBlur?: (() => void) | undefined;
};

type LabelOfArguments = {
  shown: string;
  time: string;
  mark: TimeMark;
  selected: boolean;
  nextDay?: boolean;
};

export function TimeBox({
  name,
  value,
  onChange,
  markOf,
  invalid,
  describedBy,
  runsFromHour,
  hourRef,
  onBlur,
}: TimeBoxProps) {
  const { t } = useTranslation();
  const { hour, minutes } = splitTime(value);

  function onHourChange(newHour: string) {
    if (newHour === NO_HOUR) {
      onChange('');
      return;
    }
    onChange(`${newHour}:${minutesToKeep({ hour: newHour, minutes, markOf })}`);
  }

  const markLabels = {
    working: 'rota.shift.timeWorking',
    overlaps: 'rota.shift.timeOverlaps',
    unavailable: 'rota.shift.timeUnavailable',
  } as const;

  function labelOf({ shown, time, mark, selected, nextDay = false }: LabelOfArguments) {
    if (selected || mark === 'blocked') {
      return shown;
    }
    if (mark === 'free') {
      return nextDay ? t('rota.shift.timeNextDay', { time }) : shown;
    }
    return t(markLabels[mark], { time });
  }

  return (
    <div className="flex">
      <div
        role="group"
        aria-label={name}
        className="flex h-11 w-fit max-w-full items-center rounded-lg border border-input px-1 tabular-nums focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 has-[select[aria-invalid=true]]:border-destructive"
      >
        <NativeSelect
          ref={hourRef}
          onBlur={onBlur}
          className="w-16 shrink-0 [&_[data-slot=native-select-icon]]:hidden [&_select]:h-10 [&_select]:border-0 [&_select]:bg-transparent [&_select]:px-2 [&_select]:pr-2 [&_select]:text-xl [&_select]:font-semibold [&_select]:tabular-nums [&_select]:ring-0 dark:[&_select]:bg-transparent"
          aria-label={t('timeBox.hour', { name })}
          aria-invalid={invalid}
          aria-describedby={describedBy}
          value={hour}
          onChange={(event) => onHourChange(event.target.value)}
        >
          <NativeSelectOption value={NO_HOUR}>{t('timeBox.noHour')}</NativeSelectOption>
          {hoursFrom(runsFromHour).map((option) => {
            const mark = markOfHour(option, markOf);
            return (
              <NativeSelectOption key={option} value={option} disabled={!isPickable(mark)}>
                {labelOf({
                  shown: option,
                  time: option,
                  mark,
                  selected: option === hour,
                  nextDay: isNextDay(option, runsFromHour),
                })}
              </NativeSelectOption>
            );
          })}
        </NativeSelect>
        <span aria-hidden="true" className="text-xl font-semibold">
          :
        </span>
        <NativeSelect
          className="w-16 shrink-0 [&_[data-slot=native-select-icon]]:hidden [&_select]:h-10 [&_select]:border-0 [&_select]:bg-transparent [&_select]:px-2 [&_select]:pr-2 [&_select]:text-xl [&_select]:font-semibold [&_select]:tabular-nums [&_select]:ring-0 dark:[&_select]:bg-transparent"
          aria-label={t('timeBox.minutes', { name })}
          aria-invalid={invalid}
          aria-describedby={describedBy}
          disabled={hour === NO_HOUR}
          onBlur={onBlur}
          value={minutes}
          onChange={(event) => onChange(`${hour}:${event.target.value}`)}
        >
          {minutesOfHour.map((option) => {
            const mark = markOfMinutes(hour, option, markOf);
            return (
              <NativeSelectOption key={option} value={option} disabled={!isPickable(mark)}>
                {labelOf({
                  shown: option,
                  time: hour === NO_HOUR ? option : `${hour}:${option}`,
                  mark,
                  selected: option === minutes,
                })}
              </NativeSelectOption>
            );
          })}
        </NativeSelect>
      </div>
    </div>
  );
}
