import { endTimeOptions, type EndTimeOption } from '@rota-ready/shared';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { NativeSelectOption } from '@/shadcn/components/ui/native-select';

const MINUTES_PER_HOUR = 60;

export function lengthLabel(t: TFunction, lengthMinutes: number): string {
  const hours = Math.floor(lengthMinutes / MINUTES_PER_HOUR);
  const minutes = lengthMinutes % MINUTES_PER_HOUR;
  if (hours === 0) {
    return t('endTimeOption.minutes', { minutes });
  }
  if (minutes === 0) {
    return t('endTimeOption.hours', { hours });
  }
  return t('endTimeOption.hoursAndMinutes', { hours, minutes });
}

function optionLabel(t: TFunction, { time, nextDay, lengthMinutes }: EndTimeOption): string {
  if (lengthMinutes === null) {
    return time;
  }
  const length = lengthLabel(t, lengthMinutes);
  return nextDay ? t('endTimeOption.nextDay', { time, length }) : t('endTimeOption.sameDay', { time, length });
}

type EndTimeOptionsProps = {
  startTime: string;
  markedAs?: ((time: string) => 'free' | 'working' | 'unavailable') | undefined;
};

export function EndTimeOptions({ startTime, markedAs }: EndTimeOptionsProps) {
  const { t } = useTranslation();

  return endTimeOptions(startTime).map((endTimeOption) => {
    const mark = markedAs?.(endTimeOption.time) ?? 'free';
    const label = optionLabel(t, endTimeOption);
    return (
      <NativeSelectOption key={endTimeOption.time} value={endTimeOption.time} disabled={mark === 'working'}>
        {mark === 'free' ? label : t(`endTimeOption.${mark}`, { label })}
      </NativeSelectOption>
    );
  });
}
