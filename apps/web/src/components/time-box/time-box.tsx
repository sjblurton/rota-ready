import type { Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select';
import {
  hourOfOption,
  hourOptions,
  markOfOption,
  selectedHourOption,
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
  runsFrom?: string | undefined;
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
  runsFrom,
  hourRef,
  onBlur,
}: TimeBoxProps) {
  const { t } = useTranslation();
  const { hour, minutes } = splitTime(value);

  const options = hourOptions(runsFrom);

  function onHourChange(value: string) {
    if (value === NO_HOUR) {
      onChange('');
      return;
    }
    const option = options.find((candidate) => candidate.value === value);
    const newHour = hourOfOption(value);
    const markOfChosen = option ? markOfOption(option, runsFrom, markOf) : markOf;
    onChange(`${newHour}:${minutesToKeep({ hour: newHour, minutes, markOf: markOfChosen })}`);
  }

  const shownOption = options.find((candidate) => candidate.value === selectedHourOption(value, runsFrom));
  const markOfMinutesShown = shownOption ? markOfOption(shownOption, runsFrom, markOf) : markOf;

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
          className="w-16 shrink-0 [&_[data-slot=native-select-icon]]:hidden [&_select]:h-10 [&_select]:border-0 [&_select]:bg-transparent [&_select]:px-2 [&_select]:pr-2 [&_select]:text-xl [&_select]:font-semibold [&_select]:tabular-nums [&_select]:ring-0 [&_select]:focus-visible:border-0 [&_select]:focus-visible:ring-0 [&_select]:aria-invalid:ring-0 dark:[&_select]:bg-transparent"
          aria-label={t('timeBox.hour', { name })}
          aria-invalid={invalid}
          aria-describedby={describedBy}
          value={value ? selectedHourOption(value, runsFrom) : NO_HOUR}
          onChange={(event) => onHourChange(event.target.value)}
        >
          <NativeSelectOption value={NO_HOUR}>{t('timeBox.noHour')}</NativeSelectOption>
          {options.map((option) => {
            const mark = markOfHour(option.hour, markOfOption(option, runsFrom, markOf));
            return (
              <NativeSelectOption key={option.value} value={option.value} disabled={!isPickable(mark)}>
                {labelOf({
                  shown: option.hour,
                  time: option.hour,
                  mark,
                  selected: option.value === selectedHourOption(value, runsFrom),
                  nextDay: option.nextDay,
                })}
              </NativeSelectOption>
            );
          })}
        </NativeSelect>
        <span aria-hidden="true" className="text-xl font-semibold">
          :
        </span>
        <NativeSelect
          className="w-16 shrink-0 [&_[data-slot=native-select-icon]]:hidden [&_select]:h-10 [&_select]:border-0 [&_select]:bg-transparent [&_select]:px-2 [&_select]:pr-2 [&_select]:text-xl [&_select]:font-semibold [&_select]:tabular-nums [&_select]:ring-0 [&_select]:focus-visible:border-0 [&_select]:focus-visible:ring-0 [&_select]:aria-invalid:ring-0 dark:[&_select]:bg-transparent"
          aria-label={t('timeBox.minutes', { name })}
          aria-invalid={invalid}
          aria-describedby={describedBy}
          disabled={hour === NO_HOUR}
          onBlur={onBlur}
          value={minutes}
          onChange={(event) => onChange(`${hour}:${event.target.value}`)}
        >
          {minutesOfHour.map((option) => {
            const mark = markOfMinutes(hour, option, markOfMinutesShown);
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
