import { useTranslation } from 'react-i18next';
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select';
import {
  hours,
  markOfHour,
  markOfMinutes,
  minutesOfHour,
  minutesToKeep,
  NO_HOUR,
  splitTime,
  type MarkOf,
} from './time-box-parts/time-box-parts';

type TimeBoxProps = {
  name: string;
  value: string;
  onChange: (time: string) => void;
  markOf?: MarkOf | undefined;
  invalid?: boolean | undefined;
  describedBy?: string | undefined;
  hourId?: string | undefined;
};

export function TimeBox({ name, value, onChange, markOf, invalid, describedBy, hourId }: TimeBoxProps) {
  const { t } = useTranslation();
  const { hour, minutes } = splitTime(value);

  function onHourChange(newHour: string) {
    if (newHour === NO_HOUR) {
      onChange('');
      return;
    }
    onChange(`${newHour}:${minutesToKeep({ hour: newHour, minutes, markOf })}`);
  }

  function labelOf({ shown, time, mark }: { shown: string; time: string; mark: string }) {
    if (mark === 'free') {
      return shown;
    }
    return t(mark === 'working' ? 'rota.shift.timeWorking' : 'rota.shift.timeUnavailable', { time });
  }

  return (
    <div className="flex">
      <div
        role="group"
        aria-label={name}
        className="flex h-10 w-fit max-w-full items-center rounded-lg border border-input px-1 tabular-nums focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 has-[select[aria-invalid=true]]:border-destructive"
      >
        <NativeSelect
          id={hourId}
          className="w-auto min-w-0 [&_[data-slot=native-select-icon]]:hidden [&_select]:h-8 [&_select]:border-0 [&_select]:bg-transparent [&_select]:px-2 [&_select]:text-base [&_select]:font-semibold [&_select]:ring-0 dark:[&_select]:bg-transparent"
          aria-label={t('timeBox.hour', { name })}
          aria-invalid={invalid}
          aria-describedby={describedBy}
          value={hour}
          onChange={(event) => onHourChange(event.target.value)}
        >
          <NativeSelectOption value={NO_HOUR}>{t('timeBox.noHour')}</NativeSelectOption>
          {hours.map((option) => {
            const mark = markOfHour(option, markOf);
            return (
              <NativeSelectOption key={option} value={option} disabled={mark === 'working'}>
                {labelOf({ shown: option, time: option, mark })}
              </NativeSelectOption>
            );
          })}
        </NativeSelect>
        <span aria-hidden="true" className="text-base font-semibold">
          :
        </span>
        <NativeSelect
          className="w-auto min-w-0 [&_[data-slot=native-select-icon]]:hidden [&_select]:h-8 [&_select]:border-0 [&_select]:bg-transparent [&_select]:px-2 [&_select]:text-base [&_select]:font-semibold [&_select]:ring-0 dark:[&_select]:bg-transparent"
          aria-label={t('timeBox.minutes', { name })}
          aria-invalid={invalid}
          aria-describedby={describedBy}
          disabled={hour === NO_HOUR}
          value={minutes}
          onChange={(event) => onChange(`${hour}:${event.target.value}`)}
        >
          {minutesOfHour.map((option) => {
            const mark = markOfMinutes(hour, option, markOf);
            return (
              <NativeSelectOption key={option} value={option} disabled={mark === 'working'}>
                {labelOf({ shown: option, time: hour === NO_HOUR ? option : `${hour}:${option}`, mark })}
              </NativeSelectOption>
            );
          })}
        </NativeSelect>
      </div>
    </div>
  );
}
