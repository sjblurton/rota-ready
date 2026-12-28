import { formatDayOfMonth, formatShortWeekday, formatTime, localDateOf } from '@rota-ready/shared';
import { useId, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import type { ShiftDay } from '@/features/rota/components/rota-page/rota-grid/add-shift-form-dialog/add-shift-form/shift-day-plan/shift-day-plan';
import { ShiftDayButton } from './shift-day-button/shift-day-button';

type ShiftEndTextsOfArguments = { days: ShiftDay[]; timeZone: string; t: TFunction };

function shiftEndTextsOf({ days, timeZone, t }: ShiftEndTextsOfArguments) {
  return days.flatMap(({ date, times, refusal }) => {
    if (refusal || !times) {
      return [];
    }
    const at = {
      day: `${formatShortWeekday(date)} ${formatDayOfMonth(date)}`,
      time: formatTime(times.endsAt, { timeZone }),
    };
    if (localDateOf(times.endsAt, timeZone) === date) {
      return t('rota.addDays.endAt', at);
    }
    return t('rota.addDays.endAtNextDay', at);
  });
}

type ShiftDaysProps = {
  days: ShiftDay[];
  timeZone: string;
  isUntilClose: boolean;
  onToggle: (date: string) => void;
  children: ReactNode;
};

export function ShiftDays({ days, timeZone, isUntilClose, onToggle, children }: ShiftDaysProps) {
  const { t, i18n } = useTranslation();
  const titleId = useId();
  const picked = days.filter((day) => day.isPicked);
  const ends = shiftEndTextsOf({ days: picked, timeZone, t });

  return (
    <div className="flex flex-col gap-2">
      <div role="group" aria-labelledby={titleId} className="flex flex-col gap-2">
        <span id={titleId} className="text-sm font-medium max-lg:text-base">
          {t('rota.addDays.days')}
        </span>
        <div className="grid grid-cols-7 gap-1 max-lg:gap-0.5">
          {days.map((day) => (
            <ShiftDayButton key={day.date} day={day} timeZone={timeZone} onToggle={onToggle} />
          ))}
        </div>
      </div>
      {picked.length === 0 && <p className="text-sm text-muted-foreground">{t('rota.addDays.pickADay')}</p>}
      {isUntilClose && picked.length > 1 && ends.length > 0 && (
        <p className="text-sm text-muted-foreground">
          {t('rota.addDays.ends', { ends: new Intl.ListFormat(i18n.language).format(ends) })}
        </p>
      )}
      {children}
    </div>
  );
}
