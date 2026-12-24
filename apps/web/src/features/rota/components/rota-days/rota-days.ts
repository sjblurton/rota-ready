import { weekDays, type BankHoliday } from '@rota-ready/shared';
import { cn } from '@/shadcn/lib/utils';

export interface RotaDay {
  date: string;
  isToday: boolean;
  isPast: boolean;
  isClosed: boolean;
  bankHolidayTitle: string | null;
}

type RotaDaysOfArguments = {
  weekStart: string;
  today: string;
  closedDates: string[];
  bankHolidays: BankHoliday[];
};

export function rotaDaysOf({ weekStart, today, closedDates, bankHolidays }: RotaDaysOfArguments): RotaDay[] {
  return weekDays(weekStart).map((date) => ({
    date,
    isToday: date === today,
    isPast: date < today,
    isClosed: closedDates.includes(date),
    bankHolidayTitle: bankHolidays.find((bankHoliday) => bankHoliday.date === date)?.title ?? null,
  }));
}

export function tintOf(day: RotaDay) {
  if (day.isClosed) {
    return 'day-closed text-closed-foreground';
  }
  if (day.isPast) {
    return 'day-past text-past-foreground';
  }
  return '';
}

export function rotaDayCellClassName(day: RotaDay, unavailableTint: string | null) {
  const tint = unavailableTint ?? tintOf(day);
  return cn(tint, day.isToday && 'border-x-2 border-x-today-border');
}
