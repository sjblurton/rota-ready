import type { TFunction } from 'i18next';
import {
  hourOfOption,
  hourOptions,
  isPickable,
  markOfHour,
  markOfMinutes,
  markOfOption,
  minutesOfHour,
  minutesToKeep,
  NO_HOUR,
  selectedHourOption,
  splitTime,
  type MarkOf,
  type TimeMark,
} from '../time-box-parts/time-box-parts';

export type TimeBoxChoice = { value: string; label: string; disabled: boolean };

type TimeBoxArguments = { time: string; runsFrom: string | undefined; markOf: MarkOf | undefined };

type TimeAfterHourTypedArguments = TimeBoxArguments & { hour: string; choices: TimeBoxChoice[] };

type TimeBoxChoicesArguments = TimeBoxArguments & { t: TFunction };

type LabelOfArguments = {
  t: TFunction;
  shown: string;
  time: string;
  mark: TimeMark;
  selected: boolean;
  nextDay?: boolean;
};

const markLabels = {
  working: 'rota.shift.timeWorking',
  overlaps: 'rota.shift.timeOverlaps',
  unavailable: 'rota.shift.timeUnavailable',
} as const;

function labelOf({ t, shown, time, mark, selected, nextDay = false }: LabelOfArguments) {
  if (selected || mark === 'blocked') {
    return shown;
  }
  if (mark === 'free') {
    return nextDay ? t('rota.shift.timeNextDay', { time }) : shown;
  }
  return t(markLabels[mark], { time });
}

function markOfShownHour({ time, runsFrom, markOf }: TimeBoxArguments): MarkOf | undefined {
  const shown = hourOptions(runsFrom).find((option) => option.value === selectedHourOption({ time, runsFrom }));
  return shown ? markOfOption(shown, runsFrom, markOf) : markOf;
}

export function timeAfterHourChange({ value, ...rest }: TimeBoxArguments & { value: string }): string {
  if (value === NO_HOUR) {
    return '';
  }
  const { time, runsFrom, markOf } = rest;
  const option = hourOptions(runsFrom).find((candidate) => candidate.value === value);
  const hour = hourOfOption(value);
  const markOfChosen = option ? markOfOption(option, runsFrom, markOf) : markOf;
  return `${hour}:${minutesToKeep({ hour, minutes: splitTime(time).minutes, markOf: markOfChosen })}`;
}

export function timeAfterHourTyped({ hour, choices, ...rest }: TimeAfterHourTypedArguments): string | null {
  const choice = choices.find((each) => hourOfOption(each.value) === hour && !each.disabled);
  return choice ? timeAfterHourChange({ ...rest, value: choice.value }) : null;
}

type TimeAfterMinutesChangeArguments = { time: string; minutes: string };

export function timeAfterMinutesChange({ time, minutes }: TimeAfterMinutesChangeArguments): string {
  return `${splitTime(time).hour}:${minutes}`;
}

export function timeBoxChoices({ t, ...rest }: TimeBoxChoicesArguments) {
  const { time, runsFrom, markOf } = rest;
  const { hour, minutes } = splitTime(time);
  const selectedHour = selectedHourOption({ time, runsFrom });
  const markOfMinutesShown = markOfShownHour(rest);

  const noHour: TimeBoxChoice = { value: NO_HOUR, label: t('timeBox.noHour'), disabled: false };
  const hours: TimeBoxChoice[] = hourOptions(runsFrom).map((option) => {
    const mark = markOfHour(option.hour, markOfOption(option, runsFrom, markOf));
    return {
      value: option.value,
      label: labelOf({
        t,
        shown: option.hour,
        time: option.hour,
        mark,
        selected: option.value === selectedHour,
        nextDay: option.nextDay,
      }),
      disabled: !isPickable(mark),
    };
  });
  const quarters: TimeBoxChoice[] = minutesOfHour.map((option) => {
    const mark = markOfMinutes({ hour, minutes: option, markOf: markOfMinutesShown });
    return {
      value: option,
      label: labelOf({
        t,
        shown: option,
        time: hour === NO_HOUR ? option : `${hour}:${option}`,
        mark,
        selected: option === minutes,
      }),
      disabled: !isPickable(mark),
    };
  });

  return {
    hour: { value: time ? selectedHour : NO_HOUR, choices: [noHour, ...hours] },
    minutes: { value: minutes, choices: quarters, disabled: hour === NO_HOUR },
  };
}
