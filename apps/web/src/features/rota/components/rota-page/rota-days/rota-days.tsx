import { formatLocalDate, weekDays, type BankHoliday } from '@rota-ready/shared';
import { CalendarCheck, CalendarX, Clock, Flag, History, Lock, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { TableHead } from '@/shadcn/components/ui/table';
import { cn } from '@/shadcn/lib/utils';

const markerIcon = { today: CalendarCheck, past: History, closed: Lock } as const;
const todayClassName = 'border-today-border bg-today text-today-foreground';

interface RotaDay {
  date: string;
  isToday: boolean;
  isPast: boolean;
  isClosed: boolean;
  bankHolidayTitle: string | null;
}

export function rotaDaysOf(
  weekStart: string,
  today: string,
  closedDates: string[],
  bankHolidays: BankHoliday[],
): RotaDay[] {
  return weekDays(weekStart).map((date) => ({
    date,
    isToday: date === today,
    isPast: date < today,
    isClosed: closedDates.includes(date),
    bankHolidayTitle: bankHolidays.find((bankHoliday) => bankHoliday.date === date)?.title ?? null,
  }));
}

function tintOf(day: RotaDay) {
  if (day.isClosed) return 'day-closed text-closed-foreground';
  if (day.isPast) return 'day-past text-past-foreground';
  return '';
}

export function rotaDayCellClassName(day: RotaDay, unavailableTint: string | null) {
  return cn(unavailableTint ?? tintOf(day), day.isToday && 'border-x-2 border-x-today-border');
}

function DayLabel({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <span className="flex items-center gap-1 text-xs font-semibold">
      <Icon aria-hidden="true" className="size-3.5" />
      {children}
    </span>
  );
}

export function RotaDayHead({ day }: { day: RotaDay }) {
  const { t } = useTranslation();
  return (
    <TableHead
      className={cn(
        'h-auto py-2 align-top',
        tintOf(day),
        day.isToday && cn('border-t-4 border-x-2', todayClassName),
      )}
    >
      <span className="flex flex-col gap-1">
        <span className="flex items-center gap-1">
          {formatLocalDate(day.date)}
          {day.bankHolidayTitle && (
            <Flag
              role="img"
              aria-label={t('rota.day.bankHoliday', { title: day.bankHolidayTitle })}
              className="size-3.5"
            />
          )}
        </span>
        {day.isToday && <DayLabel icon={markerIcon.today}>{t('rota.day.today')}</DayLabel>}
        {day.isPast && <DayLabel icon={markerIcon.past}>{t('rota.day.past')}</DayLabel>}
        {day.isClosed && <DayLabel icon={markerIcon.closed}>{t('rota.day.closed')}</DayLabel>}
      </span>
    </TableHead>
  );
}

function KeySwatch({ className, icon: Icon }: { className: string; icon: LucideIcon }) {
  return (
    <span aria-hidden="true" className={cn('flex size-6 shrink-0 items-center justify-center rounded border', className)}>
      <Icon className="size-3.5" />
    </span>
  );
}

export function RotaDayKey() {
  const { t } = useTranslation();
  return (
    <ul aria-label={t('rota.dayKey.label')} className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
      <li className="flex items-center gap-2">
        <KeySwatch className={cn('border-2', todayClassName)} icon={markerIcon.today} />
        {t('rota.dayKey.today')}
      </li>
      <li className="flex items-center gap-2">
        <KeySwatch className="day-past border-past-border text-past-foreground" icon={markerIcon.past} />
        {t('rota.dayKey.past')}
      </li>
      <li className="flex items-center gap-2">
        <KeySwatch className="day-closed border-closed-border text-closed-foreground" icon={markerIcon.closed} />
        {t('rota.dayKey.closed')}
      </li>
      <li className="flex items-center gap-2">
        <KeySwatch className="border-border" icon={Flag} />
        {t('rota.dayKey.bankHoliday')}
      </li>
      <li className="flex items-center gap-2">
        <KeySwatch className="day-unavailable border-unavailable-border" icon={CalendarX} />
        {t('rota.dayKey.unavailableAllDay')}
      </li>
      <li className="flex items-center gap-2">
        <KeySwatch className="day-unavailable-part border-unavailable-part-border" icon={Clock} />
        {t('rota.dayKey.unavailablePartDay')}
      </li>
    </ul>
  );
}
